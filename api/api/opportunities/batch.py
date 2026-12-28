"""Batch scans: one model call writes the searches, pages are read together and ranked, and the best are extracted a few per call."""

import asyncio
import json
import logging
import re
import time

from sqlalchemy import func, select

from api import web
from api.agent.llm.factory import get_provider
from api.agent.orchestrator import (
    TaskHalted,
    _add_usage,
    _chat_with_retry,
    _halt_reason,
)
from api.agent.tools.context import ToolContext
from api.applications.dates import parse_deadline
from api.core.config import settings
from api.core.db import SessionLocal
from api.opportunities import service
from api.opportunities.crawler import record_candidate
from api.opportunities.dedupe import normalize, title_key
from api.opportunities.extraction import (
    Extraction,
    cached_extraction,
    extract_page,
    extract_pages,
)
from api.opportunities.models import Opportunity, OpportunityStatus
from api.opportunities.official import (
    Resolution,
    aggregator_hosts,
    host_of,
    is_aggregator,
    resolve_official,
)
from api.opportunities.page_cache import get_page
from api.opportunities.page_content import normalized_url, shows_open_cycle
from api.opportunities.pipeline import (
    SEED_QUERIES,
    add_reason,
    claim_candidate,
    expand_listing,
    leads,
    lock_claim,
    rule_out,
    screen_out,
    settle,
)
from api.opportunities.prompts import CATEGORY_BRIEFS
from api.opportunities.screening import ONE_CALL, Screen, screen_page
from api.opportunities.tools import _scan_created
from api.opportunities.triage import (
    is_listing,
    local_domains,
    names_other_country,
    triage_page,
    triage_url,
)

log = logging.getLogger(__name__)

#: Pages read per host in one scan: the crawler waits between requests to a host.
HOST_CAP = 6
#: Reads that outlast the scan's time limit still finish, so the next scan has them cached.
_late_reads: set[asyncio.Task] = set()

_QUERY_PROMPT = (
    "Write {count} varied web searches that surface pages of single, currently open "
    "opportunities for this audience and region. The focus notes, when given, decide "
    "what counts. Vary the funder: local government and universities, embassies and "
    "development partners, international foundations, industry. Include the coming "
    "year where useful. Call return_queries once."
)
_QUERY_TOOL = {
    "name": "return_queries",
    "description": "Return the searches.",
    "parameters": {
        "type": "object",
        "properties": {"queries": {"type": "array", "items": {"type": "string"}}},
        "required": ["queries"],
        "additionalProperties": False,
    },
    "strict": True,
}


def seed_queries(category: str, region: str) -> list[str]:
    domains = local_domains(region)
    return [
        q.format(
            region=region, year=service.today().year, cc=domains[0] if domains else ""
        )
        for q in SEED_QUERIES.get(category, ())
        if domains or "{cc}" not in q
    ]


async def write_queries(
    category: str, region: str, focus: str, kinds: list[str]
) -> list[str]:
    response = await _chat_with_retry(
        get_provider(),
        [
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "region": region,
                        "audience": CATEGORY_BRIEFS[category],
                        "today": service.today().isoformat(),
                        "focus_notes": focus,
                        "listing_types": [k.replace("_", " ") for k in kinds],
                    },
                    ensure_ascii=False,
                ),
            }
        ],
        _QUERY_PROMPT.format(count=settings.batch_queries),
        [_QUERY_TOOL],
        0,
    )
    _add_usage(response.usage, 1)
    raw = response.tool_calls[0].arguments.get("queries") if response.tool_calls else []
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError:
            raw = []
    queries = [q.strip()[:200] for q in raw or [] if isinstance(q, str) and q.strip()]
    return list(dict.fromkeys(queries))[: settings.batch_queries] or seed_queries(
        category, region
    )


def rank(page, screen: Screen, category: str, hosts) -> float:
    score = 0.0
    for key, good, weight in (
        ("category", category, 1),
        ("page", ONE_CALL, 1),
        ("apply", "yes", 0.5),
        ("region", "eligible", 0.5),
        ("open", "open", 0.5),
    ):
        answer = screen.answers.get(key)
        if answer is not None and answer.choice == good:
            score += weight * (answer.confidence or 0)
    if shows_open_cycle(page.text, page.metadata, service.today()):
        score += 0.3
    if not is_aggregator(page.url, hosts):
        score += 0.2
    return score


_GENERIC = frozenset(
    [
        "the",
        "for",
        "and",
        "with",
        "from",
        "apply",
        "applications",
        "application",
        "open",
        "call",
        "fully",
        "funded",
        "scholarship",
        "scholarships",
        "fellowship",
        "fellowships",
        "grant",
        "grants",
        "programme",
        "program",
        "programs",
        "programmes",
        "award",
        "awards",
        "students",
        "student",
        "opportunity",
        "opportunities",
        "international",
        "african",
        "africa",
        "now",
        "how",
        "eligible",
        "deadline",
    ]
)


def title_words(title: str, region: str = "") -> set[str]:
    name = re.split(r"\s+[|–—-]\s+", title)[0]
    skip = {*_GENERIC, *normalize(region).split()}
    return {w for w in title_key(name).split() if len(w) > 2 and w not in skip}


def same_call(a: set[str], b: set[str]) -> bool:
    shared = len(a & b)
    return shared >= 2 and shared / min(len(a), len(b)) >= 0.75


def group(ranked: list, region: str) -> tuple[list, list]:
    """(pages to extract, pages that look like the same call as a better one)."""
    first, repeats, kept = [], [], []
    for item in ranked:
        words = title_words(item[1].title, region)
        if any(same_call(words, other) for other in kept):
            repeats.append(item)
        else:
            first.append(item)
            kept.append(words)
    return first, repeats


async def _within(coros, seconds: float) -> list:
    """Results in order, None for work that failed or did not finish in time."""
    tasks = [asyncio.create_task(c) for c in coros]
    if not tasks:
        return []
    try:
        await asyncio.wait(tasks, timeout=seconds)
    except asyncio.CancelledError:
        for task in tasks:
            task.cancel()
        raise
    out = []
    for task in tasks:
        if not task.done():
            _late_reads.add(task)
            task.add_done_callback(_forget)
            out.append(None)
        elif task.exception() is not None:
            log.warning("batch scan: %s", task.exception())
            out.append(None)
        else:
            out.append(task.result())
    return out


def _forget(task: asyncio.Task) -> None:
    _late_reads.discard(task)
    if not task.cancelled():
        task.exception()


async def _site_leads(session, sites: list[str]) -> tuple[list[str], list[dict]]:
    pages = await _within([get_page(s) for s in sites], settings.batch_read_seconds)
    urls, found = [], []
    for site, page in zip(sites, pages, strict=True):
        if page is None or page.error:
            continue
        links = page.metadata.get("links") or []
        found += [{"url": x["url"], "title": x.get("title", "")} for x in links]
        if not links:
            urls.append(site)
    return urls, found


async def _claim(session, category: str, region: str, urls, limit: int) -> list:
    """[(candidate, claim token)]; `urls` None takes the crawler's waiting candidates."""
    claimed, hosts, sources = [], {}, {}
    while len(claimed) < limit:
        row = await claim_candidate(
            session,
            category,
            region,
            prefer_local=urls is not None or len(claimed) < limit // 2,
            skip_sources=frozenset(s for s, n in sources.items() if n >= HOST_CAP),
            urls=urls,
        )
        if row is None:
            break
        if urls is not None:
            urls = [u for u in urls if u != row.url]
        host = host_of(row.url)
        if hosts.get(host, 0) >= HOST_CAP:
            row.claim_token = row.claimed_until = None
            if urls is None:
                if row.source_id is None:
                    break
                sources[row.source_id] = HOST_CAP
            continue
        hosts[host] = hosts.get(host, 0) + 1
        if row.source_id:
            sources[row.source_id] = sources.get(row.source_id, 0) + 1
        claimed.append((row, row.claim_token))
    await session.commit()
    return claimed


async def _read(candidate, category: str, region: str):
    """(page, reason ruled out, screen) without touching the task's own session."""
    async with SessionLocal() as session:
        reason = await triage_url(session, candidate)
    guess = "region_guess:" + region.strip().casefold()
    if (
        reason is None
        and candidate.reason != guess
        and names_other_country(f"{candidate.url} {candidate.title}", region)
    ):
        reason = guess
    if reason:
        return None, reason, None
    page = await get_page(candidate.url, need="outbound")
    async with SessionLocal() as session:
        reason = await triage_page(session, candidate, page, service.today())
    if reason or is_listing(page):
        return page, reason, None
    if await cached_extraction(page, region):
        return page, None, Screen()
    screen = await screen_page(
        page, category=category, region=region, today=service.today().isoformat()
    )
    return page, None, screen


async def _extract(pages: list, category: str, region: str) -> dict:
    today = service.today().isoformat()
    found, fresh = {}, []
    for page in pages:
        cached = await cached_extraction(page, region)
        if cached:
            official = page.metadata.get("official", True)
            found[page.url] = (
                official,
                Extraction.model_validate_json(json.dumps(cached)),
            )
        else:
            fresh.append(page)
    size = max(1, settings.batch_pages_per_call)
    answers = await asyncio.gather(
        *[
            extract_pages(fresh[i : i + size], region=region, today=today)
            for i in range(0, len(fresh), size)
        ],
        return_exceptions=True,
    )
    errors = [a for a in answers if isinstance(a, BaseException)]
    for answer in answers:
        if isinstance(answer, dict):
            found.update(answer)
    if errors and len(errors) == len(answers):
        raise errors[0]
    missing = [p for p in fresh if p.url not in found]
    if missing:
        log.info("batch scan: %s of %s pages retried alone", len(missing), len(fresh))
    retried = await asyncio.gather(
        *[
            extract_page(p, category=category, region=region, today=today)
            for p in missing
        ],
        return_exceptions=True,
    )
    for page, result in zip(missing, retried, strict=True):
        if isinstance(result, Extraction):
            found[page.url] = (True, result)
        elif isinstance(result, asyncio.CancelledError):
            raise result
    return found


async def already_listed(session, found) -> bool:
    """The same title and deadline are listed, however the organization is worded."""
    deadline = parse_deadline(found.deadline) if found and found.deadline else None
    title = title_key(found.title) if found else ""
    if deadline is None or len(title.split()) < 3:
        return False
    return (
        await session.execute(
            select(Opportunity.id)
            .where(
                Opportunity.deadline == deadline.isoformat(),
                Opportunity.status != OpportunityStatus.archived.value,
                func.split_part(Opportunity.dedupe_key, "|", 2) == title,
            )
            .limit(1)
        )
    ).first() is not None


async def run_batch_scan(
    session, task, scan, category: str, *, focus: str, member_hosts, on_event=None
) -> dict:
    started = time.monotonic()
    region = (scan.region or "").strip() or settings.opportunity_default_region
    metrics = dict(task.metrics or {})
    stages: dict[str, float] = {}
    lap = started
    ctx = ToolContext(session, scan)
    ctx.category = category
    ctx.save_via = "crawler"
    ctx.member_hosts = member_hosts
    ctx.opportunities_saved = metrics.get("crawler_saved", 0)
    kinds = list(scan.kinds or [])

    async def stage(name: str) -> None:
        nonlocal lap
        now = time.monotonic()
        stages[name] = round(now - lap, 1)
        lap = now
        metrics["stages"] = dict(stages)
        task.metrics = dict(metrics)
        await session.commit()
        if halted := await _halt_reason(ctx):
            raise TaskHalted(halted)
        await session.commit()

    async def tell(tool: str, given: dict, result: dict, ok: bool = True) -> None:
        if on_event:
            await on_event(
                {"turn": 1, "tool": tool, "input": given, "result": result, "ok": ok}
            )

    queries = await write_queries(category, region, focus, kinds)
    await stage("queries")

    searches = await asyncio.gather(
        *[web.search_web(q) for q in queries], return_exceptions=True
    )
    failed = [r for r in searches if isinstance(r, BaseException)]
    results = []
    for query, answer in zip(queries, searches, strict=True):
        ok = not isinstance(answer, BaseException)
        await tell(
            "search_web",
            {"query": query},
            {"results": web.brief_results(answer)} if ok else {"error": str(answer)},
            ok,
        )
        if ok:
            results += answer
    site_urls, site_links = await _site_leads(session, list(scan.sites or []))
    urls = [normalized_url(u) for u in site_urls]
    for url in urls:
        await record_candidate(
            session, url, category_hints=[category], reason="member_site"
        )
    for lead in await leads(session, site_links + results, region):
        await record_candidate(
            session,
            lead["url"],
            category_hints=[category],
            title=lead["title"],
            reason="search_lead",
        )
        urls.append(normalized_url(lead["url"]))
    await session.commit()
    urls = list(dict.fromkeys(urls))
    claimed = await _claim(session, category, region, urls, settings.batch_max_pages)
    # The crawler's waiting pages answer a general scan, not a member's specific request.
    if not focus and not kinds:
        claimed += await _claim(
            session, category, region, None, settings.batch_max_queued
        )
    metrics["leads"] = len(urls)
    metrics["candidates_considered"] = len(claimed)
    await stage("search")

    hosts = await aggregator_hosts(session)
    await session.commit()
    reads = await _within(
        [_read(c, category, region) for c, _ in claimed], settings.batch_read_seconds
    )
    await stage("read")

    async def close(candidate) -> None:
        candidate.claim_token = candidate.claimed_until = None
        reason = candidate.reason
        await session.commit()
        await tell(
            "crawl_candidate",
            {"url": candidate.url},
            {"status": candidate.status, "reason": reason},
            candidate.status == "extracted",
        )

    ranked = []
    for (candidate, token), read in zip(claimed, reads, strict=True):
        page, reason, screen = read or (None, None, None)
        if not await lock_claim(session, candidate, token):
            continue
        if read is None:
            add_reason(metrics, "read_too_slow")
        elif page is not None and reason is None and is_listing(page):
            await expand_listing(session, candidate, page, metrics)
            rule_out(candidate, "listing_expanded", metrics)
        elif reason is not None:
            rule_out(candidate, reason, metrics)
        elif screen.skip:
            screen_out(candidate, screen, region, metrics)
        else:
            candidate.content_hash = page.content_hash
            score = rank(page, screen, category, hosts)
            ranked.append((candidate, page, token, score))
            await session.commit()
            continue
        await close(candidate)
    ranked.sort(key=lambda item: -item[3])
    chosen, repeats = group(ranked, region)
    limit = settings.batch_max_extractions
    for candidate, *_ in repeats + chosen[limit:]:
        add_reason(metrics, "left_for_later")
        await close(candidate)
    chosen = chosen[:limit]
    metrics["repeats"] = len(repeats)
    metrics["extraction_attempts"] = len(chosen)
    await stage("rank")

    found = await _extract([page for _, page, _, _ in chosen], category, region)
    metrics["extracted"] = len(found)
    await stage("extract")

    reposts = [
        (page, found[page.url][1].opportunity)
        for _, page, _, _ in chosen
        if page.url in found
        and found[page.url][1].opportunity is not None
        and (not found[page.url][0] or is_aggregator(page.url, hosts))
    ]
    resolutions = await _within(
        [
            resolve_official(
                page,
                title=o.title,
                organization=o.organization,
                deadline=o.deadline,
                preferred_link=o.link,
                hosts=hosts,
                fetch=get_page,
            )
            for page, o in reposts
        ],
        settings.batch_read_seconds,
    )
    official = {
        page.url: r or Resolution()
        for (page, _), r in zip(reposts, resolutions, strict=True)
    }
    await stage("official")

    room = settings.max_opportunities_per_run - await _scan_created(
        session, scan.id, via="crawler"
    )
    room = min(room, settings.max_opportunities_per_task - ctx.opportunities_saved)
    already = metrics.get("crawler_saved", 0)
    for candidate, page, token, _ in chosen:
        if not await lock_claim(session, candidate, token):
            continue
        entry = found.get(page.url)
        if entry is None:
            add_reason(metrics, "no_answer")
        elif metrics.get("crawler_saved", 0) - already >= room:
            add_reason(metrics, "left_for_later")
        elif (
            kinds
            and entry[1].opportunity is not None
            and entry[1].opportunity.kind.value not in kinds
        ):
            add_reason(metrics, "other_kind")
        elif await already_listed(session, entry[1].opportunity):
            candidate.status, candidate.reason = "duplicate", "same_title_and_deadline"
            add_reason(metrics, "same_title_and_deadline")
        else:
            kept = await settle(
                ctx,
                scan,
                candidate,
                token,
                page,
                entry[1],
                hosts,
                metrics,
                repost=page.url in official,
                resolution=official.get(page.url),
            )
            if not kept:
                continue
        await close(candidate)
    await stage("save")
    metrics["pipeline_seconds"] = round(time.monotonic() - started, 2)
    task.metrics = dict(metrics)
    await session.commit()
    log.info(
        "batch scan %s %s in %s: %s leads, %s read, %s extracted, %s saved %s",
        scan.id[:8],
        category,
        region,
        len(urls),
        len(claimed),
        len(found),
        metrics.get("crawler_saved", 0),
        stages,
    )
    skipped = ", ".join(
        f"{n} {reason.replace('_', ' ')}"
        for reason, n in (metrics.get("triaged_out") or {}).items()
    )
    return {
        "final_text": (
            f"Saved: {'; '.join(ctx.saved_titles) or 'None'}\n"
            f"Skipped: {skipped or 'None'}"
            + ("\nWeb search was unavailable." if len(failed) == len(searches) else "")
        ),
        "turns": 1,
    }
