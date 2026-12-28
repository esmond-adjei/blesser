import json
import re
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator

from api.agent.llm.factory import get_provider
from api.agent.orchestrator import _add_usage, _chat_with_retry
from api.agent.untrusted import UNTRUSTED_CONTENT_RULE
from api.core.config import settings
from api.opportunities.page_content import Page, deadline_dates
from api.opportunities.schemas import AgentOpportunityIn, clipped


class ExtractedOpportunity(AgentOpportunityIn):
    model_config = ConfigDict(extra="forbid", strict=True)

    @model_validator(mode="before")
    @classmethod
    def complete_fields(cls, value):
        if isinstance(value, dict) and (
            missing := cls.model_fields.keys() - value.keys()
        ):
            raise ValueError("Missing extraction fields: " + ", ".join(sorted(missing)))
        return value


class Extraction(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    relevant: bool
    region_eligible: bool
    reason: Annotated[str, clipped(500)] = Field(max_length=500)
    confidence: float = Field(ge=0, le=1)
    opportunity: ExtractedOpportunity | None


def extraction_schema() -> dict:
    schema = Extraction.model_json_schema()

    def strict(node):
        if isinstance(node, dict):
            node.pop("default", None)
            if node.get("type") == "object":
                node["additionalProperties"] = False
                node["required"] = list(node.get("properties", {}))
            for value in node.values():
                strict(value)
        elif isinstance(node, list):
            for value in node:
                strict(value)

    strict(schema)
    return schema


_SIGNAL_WORDS = (
    "deadline",
    "eligib",
    "apply",
    "africa",
    "rolling",
    "funding",
    "scholarship",
)


def signal_words(region: str) -> tuple[str, ...]:
    """Lines with these words survive trimming; the scan's region counts as one."""
    words = [w for w in region.casefold().replace(",", " ").split() if len(w) >= 3]
    return (*_SIGNAL_WORDS, *words)


def trimmed_text(page: Page, region: str = "") -> str:
    limit = settings.extraction_max_chars
    if len(page.text) <= limit:
        return page.text
    lines = page.text.splitlines()
    keys = signal_words(region)
    signals = [line for line in lines if any(key in line.lower() for key in keys)]
    tail = "\n".join(signals)[: limit // 2]
    return page.text[: limit - len(tail)] + "\n" + tail


def _cache_key(region: str) -> str:
    return (
        f"v1:{settings.llm_provider}:{settings.llm_model}:{region.strip().casefold()}"
    )


async def cached_extraction(page: Page, region: str) -> dict | None:
    from api.core.db import SessionLocal
    from api.opportunities.crawl_models import PageCache

    async with SessionLocal() as session:
        row = await session.get(PageCache, page.url)
        return (
            row.metadata_json.get("extractions", {}).get(_cache_key(region))
            if row and row.content_hash == page.content_hash
            else None
        )


async def extract_page(
    page: Page, *, category: str, region: str, today: str
) -> Extraction:
    cached = await cached_extraction(page, region)
    if cached:
        return Extraction.model_validate_json(json.dumps(cached))
    schema = extraction_schema()
    response = await _chat_with_retry(
        get_provider(),
        [
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "url": page.url,
                        "preferred_category": category,
                        "region": region,
                        "today": today,
                        "title": page.title,
                        "deadline_dates": [
                            d.isoformat()
                            for d in deadline_dates(page.text, page.metadata)
                        ],
                        "page_text": trimmed_text(page, region),
                    },
                    ensure_ascii=False,
                ),
            }
        ],
        "Extract one named, currently open opportunity from the supplied page. Call extract_opportunity exactly once. relevant=false means a generic page, a closed call or no opportunity anywhere. region_eligible=false means a real opportunity excludes the target region. Assign the actual audience category even when it differs from preferred_category. Never invent facts. Use ISO deadline only when stated, empty strings or lists for missing fields. source_url must equal the supplied URL. Preserve country restrictions. confidence measures certainty of openness, eligibility and fields. "
        + UNTRUSTED_CONTENT_RULE,
        [
            {
                "name": "extract_opportunity",
                "description": "Return the page extraction.",
                "parameters": schema,
                "strict": True,
            }
        ],
        0,
    )
    _add_usage(response.usage, 0)
    if response.truncated:
        raise ValueError("extraction truncated")
    if response.tool_calls:
        if (
            len(response.tool_calls) != 1
            or response.tool_calls[0].name != "extract_opportunity"
        ):
            raise ValueError("expected one extraction")
        result = Extraction.model_validate_json(
            json.dumps(response.tool_calls[0].arguments)
        )
    else:
        result = Extraction.model_validate_json(response.text)
    await store_extraction(page, region, result)
    return result


async def store_extraction(
    page: Page, region: str, result: Extraction, official: bool | None = None
) -> None:
    from api.core.db import SessionLocal
    from api.opportunities.crawl_models import PageCache

    async with SessionLocal() as session:
        row = await session.get(PageCache, page.url, with_for_update=True)
        if row and row.content_hash == page.content_hash:
            metadata = dict(row.metadata_json)
            metadata["extractions"] = {
                **metadata.get("extractions", {}),
                _cache_key(region): result.model_dump(mode="json"),
            }
            if official is not None:
                metadata["official"] = official
            row.metadata_json = metadata
            await session.commit()


_FOCUS_WORDS = (
    *_SIGNAL_WORDS,
    "closing",
    "open to",
    "who can",
    "award",
    "stipend",
    "cover",
    "benefit",
    "require",
    "nationals",
    "citizens",
    "countr",
)
_YEAR = re.compile(r"\b20\d\d\b")


def focused_text(page: Page, region: str = "", limit: int = 3500) -> str:
    """The page's opening, then its lines most likely to state dates, eligibility or money."""
    text = page.text.partition("\nStructured page data:\n")[0]
    text = re.sub(r"\]\([^)]*\)", "]", text)
    if len(text) <= limit:
        return text
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    head, size = [], 0
    while len(head) < len(lines) and size < limit * 0.45:
        head.append(lines[len(head)][:900])
        size += len(head[-1]) + 1
    rest = lines[len(head) :]
    words = {*_FOCUS_WORDS, *signal_words(region)}
    scores = [
        sum(w in line.lower() for w in words) + 2 * bool(_YEAR.search(line))
        for line in rest
    ]
    kept = set()
    for index in sorted(range(len(rest)), key=lambda i: (-scores[i], i)):
        if not scores[index] or size >= limit:
            break
        kept.add(index)
        size += min(len(rest[index]), 700) + 1
    return "\n".join(head + [rest[i][:700] for i in sorted(kept)])


_BATCH_PROMPT = (
    "For each supplied page extract its one named, currently open opportunity. Call "
    "extract_opportunities once, with one entry per page. relevant=false means a "
    "generic page, a list of many, a closed call or no opportunity. "
    "region_eligible=false means a real opportunity excludes the target region. When "
    "either is false set opportunity to null. official=true only when the page is on "
    "the site of the organization that funds or runs the opportunity; news sites, "
    "blogs and listing sites that repost it are official=false. title is the "
    "scheme's own name, never a news headline. organization is the funder or host, "
    "not the site. Assign the actual audience category. Never invent facts. deadline "
    "is yyyy-mm-dd and only when stated; use empty strings or lists for missing "
    "fields. url and source_url must equal the page's url. Preserve country "
    "restrictions. confidence measures certainty of openness, eligibility and "
    "fields. Write tersely: summary at most 2 sentences, eligibility and benefits at "
    "most 40 words each, at most 6 requirements and 5 tags, reason at most 12 words. "
)


def _batch_schema() -> dict:
    entry = extraction_schema()
    defs = entry.pop("$defs", {})
    entry["properties"] = {
        "url": {"type": "string"},
        "official": {"type": "boolean"},
        **entry["properties"],
    }
    entry["required"] = list(entry["properties"])
    return {
        "type": "object",
        "properties": {"pages": {"type": "array", "items": entry}},
        "required": ["pages"],
        "additionalProperties": False,
        "$defs": defs,
    }


def _unwrapped(value):
    """Some models send nested JSON as a string."""
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return None
    return value


def read_entry(entry) -> tuple[str, bool, Extraction] | None:
    entry = _unwrapped(entry)
    if not isinstance(entry, dict):
        return None
    entry = dict(entry)
    url, official = str(entry.pop("url", "")), entry.pop("official", False) is True
    entry["opportunity"] = _unwrapped(entry.get("opportunity"))
    if isinstance(entry["opportunity"], dict):
        found = entry["opportunity"]
        found["deadline"] = re.sub(
            r"^(\d{4}-\d\d-\d\d)T.*$", r"\1", str(found.get("deadline") or "")
        )
    try:
        return url, official, Extraction.model_validate_json(json.dumps(entry))
    except ValueError:
        return None


async def extract_pages(
    pages: list[Page], *, region: str, today: str
) -> dict[str, tuple[bool, Extraction]]:
    """{url: (official, extraction)} from one request; pages without a valid answer are left out."""
    response = await _chat_with_retry(
        get_provider(),
        [
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "region": region,
                        "today": today,
                        "pages": [
                            {
                                "url": page.url,
                                "title": page.title,
                                "deadline_dates": [
                                    d.isoformat()
                                    for d in deadline_dates(page.text, page.metadata)
                                ],
                                "page_text": focused_text(page, region),
                            }
                            for page in pages
                        ],
                    },
                    ensure_ascii=False,
                ),
            }
        ],
        _BATCH_PROMPT + UNTRUSTED_CONTENT_RULE,
        [
            {
                "name": "extract_opportunities",
                "description": "Return one entry per supplied page.",
                "parameters": _batch_schema(),
                "strict": True,
            }
        ],
        0,
        max_tokens=settings.batch_max_tokens,
    )
    _add_usage(response.usage, 1)
    answer = (
        response.tool_calls[0].arguments
        if response.tool_calls
        else _unwrapped(response.text)
    )
    entries = _unwrapped(answer.get("pages")) if isinstance(answer, dict) else None
    by_url = {page.url: page for page in pages}
    found = {}
    for entry in entries if isinstance(entries, list) else []:
        read = read_entry(entry)
        if read is None or read[0] not in by_url:
            continue
        url, official, result = read
        found[url] = (official, result)
        await store_extraction(by_url[url], region, result, official)
    return found
