"""Re-verify one listing with at most one model call on the pages it already points at."""

import json

from api.agent.llm.factory import get_provider
from api.agent.orchestrator import RESULT_PREVIEW_CHARS, _add_usage, _chat_with_retry
from api.agent.untrusted import UNTRUSTED_CONTENT_RULE
from api.applications.dates import parse_deadline
from api.opportunities import service
from api.opportunities.dedupe import title_key
from api.opportunities.extraction import focused_text
from api.opportunities.models import OpportunityStatus
from api.opportunities.official import (
    aggregator_hosts,
    is_aggregator,
    resolve_official,
)
from api.opportunities.page_cache import get_page
from api.opportunities.page_content import deadline_dates, normalized_url
from api.opportunities.tools import handle_save_opportunity, record_fetch

MIN_TEXT = 120

_PROMPT = (
    "Decide whether the supplied pages confirm that this one listing is open now. Call "
    "report_check once. verdict=open only when a page names this opportunity and it "
    "accepts applications now, is about to open, or takes them all year; a page that "
    "names it and states no deadline or closure counts as open. verdict=closed when "
    "its deadline has passed or it says it closed. verdict=not_stated when no page is "
    "about this opportunity. page_url is the page that shows it. official=true only "
    "when that page is on the site of the organization that funds, runs or hosts the "
    "opportunity, or its application form; job boards, blogs, news and listing sites "
    "that repost it are official=false. title is its name as "
    "the page gives it now, including the cycle. deadline is yyyy-mm-dd and only when "
    "a page states this opportunity's own final deadline, otherwise empty. "
    "eligibility is at most 40 words. reason is at most 25 words. Never invent facts. "
)
_CYCLE = (
    "This listing closed earlier: verdict=open only when a page advertises a new "
    "cycle with a deadline ahead or rolling applications. "
)
_TOOL = {
    "name": "report_check",
    "description": "Return the verdict on this listing.",
    "parameters": {
        "type": "object",
        "properties": {
            "verdict": {"type": "string", "enum": ["open", "closed", "not_stated"]},
            "page_url": {"type": "string"},
            "official": {"type": "boolean"},
            "title": {"type": "string"},
            "deadline": {"type": "string"},
            "rolling": {"type": "boolean"},
            "eligibility": {"type": "string"},
            "reason": {"type": "string"},
        },
        "required": [
            "verdict",
            "page_url",
            "official",
            "title",
            "deadline",
            "rolling",
            "eligibility",
            "reason",
        ],
        "additionalProperties": False,
    },
    "strict": True,
}


async def official_pages(session, row) -> tuple[list, list[str]]:
    """(readable pages that may confirm the listing, URLs tried). Reposts never count."""
    hosts = await aggregator_hosts(session)
    await session.commit()
    pages, tried = [], []
    for url in dict.fromkeys(u for u in (row.source_url, row.link) if u):
        if normalized_url(url) in {normalized_url(t) for t in tried}:
            continue
        tried.append(url)
        page = await get_page(url, need="outbound")
        if page.error or len(page.text.strip()) < MIN_TEXT:
            continue
        if is_aggregator(page.url, hosts):
            found = await resolve_official(
                page,
                title=row.title,
                organization=row.organization,
                hosts=hosts,
                fetch=get_page,
            )
            tried += found.tried
            page = found.page
        if page is not None and page.url not in {p.url for p in pages}:
            pages.append(page)
    return pages[:2], tried


async def judge(row, pages: list, today: str) -> dict:
    response = await _chat_with_retry(
        get_provider(),
        [
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "today": today,
                        "listing": {
                            "title": row.title,
                            "organization": row.organization,
                            "deadline": row.deadline,
                            "rolling": row.rolling,
                        },
                        "pages": [
                            {
                                "url": page.url,
                                "title": page.title,
                                "deadline_dates": [
                                    d.isoformat()
                                    for d in deadline_dates(page.text, page.metadata)
                                ],
                                "page_text": focused_text(page, row.title),
                            }
                            for page in pages
                        ],
                    },
                    ensure_ascii=False,
                ),
            }
        ],
        _PROMPT
        + (_CYCLE if row.status == OpportunityStatus.archived.value else "")
        + UNTRUSTED_CONTENT_RULE,
        [_TOOL],
        0,
    )
    _add_usage(response.usage, 1)
    if response.tool_calls:
        return dict(response.tool_calls[0].arguments)
    return {"verdict": "not_stated", "reason": (response.text or "No verdict.")[:200]}


async def recheck(session, row, ctx, on_event=None) -> str:
    """Save the listing when a page confirms it; returns what was found."""

    async def tell(tool: str, given: dict, result: dict) -> None:
        if on_event:
            await on_event(
                {
                    "turn": 1,
                    "tool": tool,
                    "input": given,
                    "result": result,
                    "result_preview": str(result.get("text") or result)[
                        :RESULT_PREVIEW_CHARS
                    ],
                    "ok": "error" not in result,
                }
            )

    pages, tried = await official_pages(session, row)
    for page in pages:
        record_fetch(ctx, page.url, page.text)
        await tell("fetch_page", {"url": page.url}, {"text": page.text})
    if not pages:
        return "No official page could be read. Tried: " + (", ".join(tried) or "none")
    answer = await judge(row, pages, service.today().isoformat())
    reason = str(answer.get("reason") or "")[:300]
    if answer.get("verdict") != "open":
        return f"Not confirmed ({answer.get('verdict')}): {reason}"

    if answer.get("official") is not True:
        return f"Not confirmed: only a repost was found. {reason}"

    page = next((p for p in pages if p.url == answer.get("page_url")), pages[0])
    title = str(answer.get("title") or "")
    if title_key(title) != title_key(row.title):
        title = row.title
    stated = parse_deadline(str(answer.get("deadline") or "")[:10])
    current = row.deadline_date
    moved = (
        row.status != OpportunityStatus.archived.value
        and stated is not None
        and current is not None
        and current >= service.today()
        and stated != current
    )
    if moved and deadline_dates(page.text, page.metadata) != [stated]:
        return f"Not confirmed: the page's deadline is unclear, {stated} or {current}."
    given = {
        "title": title,
        "organization": row.organization,
        "category": row.category,
        "kind": row.kind,
        "eligibility": str(answer.get("eligibility") or ""),
        "deadline": stated.isoformat() if stated else "",
        "rolling": answer.get("rolling") is True,
        "source_url": page.url,
    }
    saved = await handle_save_opportunity(given, ctx)
    await tell("save_opportunity", given, saved)
    if "error" in saved:
        return "Not confirmed: " + saved["error"]
    if moved:
        row.deadline, row.deadline_date = stated.isoformat(), stated
        await session.flush()
    return "Confirmed: " + reason
