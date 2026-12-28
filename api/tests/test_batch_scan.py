import asyncio
import json
import uuid

import httpx
import pytest
from sqlalchemy import select

from api import web
from api.agent.llm.base import LLMResponse, ToolCall
from api.core.config import settings
from api.core.db import SessionLocal
from api.opportunities import batch, extraction, page_cache
from api.opportunities.batch import group, same_call, title_words
from api.opportunities.crawl_models import CrawlCandidate
from api.opportunities.models import Opportunity
from api.opportunities.page_content import Page
from api.scans import queue
from api.scans import service as scans
from tests.conftest import TEST_USER_ID


def entry(url, title, **values):
    return {
        "url": url,
        "official": True,
        "relevant": True,
        "region_eligible": True,
        "reason": "Open",
        "confidence": 0.95,
        "opportunity": {
            "title": title,
            "organization": "Accra Fund",
            "category": "research",
            "kind": "grant",
            "summary": "",
            "eligibility": "",
            "benefits": "",
            "location": "",
            "countries": [],
            "requirements": [],
            "tags": [],
            "deadline": "2027-04-30",
            "rolling": False,
            "link": "",
            "source_url": url,
        },
        **values,
    }


def html(title, links="", deadline="30 April 2027"):
    return (
        f"<html><title>{title}</title><body><main><h1>{title} by Accra Fund</h1><p>Researchers "
        "in Ghana are invited to apply for this award, which covers field work, travel "
        f"and equipment for one year. Deadline: {deadline}.</p>{links}</main></body></html>"
    )


@pytest.fixture
def world(monkeypatch):
    """Fake searches, pages and model; returns the pieces each test fills in."""
    monkeypatch.setattr(settings, "scan_agent_mode", "batch")
    monkeypatch.setattr(settings, "typesafe_api_key", "")
    pages, results, entries, calls = {}, [], {}, []

    async def search(query, max_results=8):
        if query == "broken":
            raise RuntimeError("search down")
        return results

    async def fetch(target, **kwargs):
        if target not in pages:
            request = httpx.Request("GET", target)
            raise httpx.HTTPStatusError(
                "gone", request=request, response=httpx.Response(404, request=request)
            )
        return httpx.Response(200, request=httpx.Request("GET", target)), pages[target]

    async def config(session):
        return {"crawler": {"host_interval_seconds": 0, "page_cache_seconds": 3600}}

    class Model:
        async def chat(self, tools, messages, **kwargs):
            name = tools[0]["name"]
            sent = json.loads(messages[0]["content"])
            calls.append((name, sent))
            if name == "return_queries":
                given = {"queries": ["fellowships", "broken"]}
            elif name == "extract_opportunities":
                given = {
                    "pages": [
                        entries[p["url"]] for p in sent["pages"] if p["url"] in entries
                    ]
                }
            else:
                alone = entry(sent["url"], sent["title"])
                given = {k: v for k, v in alone.items() if k not in ("url", "official")}
            return LLMResponse(
                tool_calls=[ToolCall(id="x", name=name, arguments=given)],
                usage={"input_tokens": 100, "output_tokens": 10},
            )

    monkeypatch.setattr(web, "search_web", search)
    monkeypatch.setattr(page_cache, "get_document", fetch)
    monkeypatch.setattr(page_cache, "get_settings", config)
    monkeypatch.setattr(batch, "get_provider", Model)
    monkeypatch.setattr(extraction, "get_provider", Model)
    return pages, results, entries, calls


async def scan_once(session, **values):
    scan = await scans.start_scan(
        session,
        TEST_USER_ID,
        categories=["research"],
        kind="member",
        focus="field work",
        **values,
    )
    task = await queue.claim_next_task(session, scan_id=scan.id)
    await queue.process_claimed(session, task)
    assert task.status.value == "done", task.error
    return scan, task


def test_a_batch_scan_saves_official_pages_and_skips_the_rest(world):
    pages, results, entries, calls = world
    tag = "q" + uuid.uuid4().hex[:8]
    own = f"https://{tag}-fund.example/grant"
    repeat = f"https://{tag}-blog.example/grant-again"
    news = f"https://{tag}-news.example/grant-story"
    official = f"https://{tag}-host.example/call"
    closed = f"https://{tag}-old.example/grant"
    unanswered = f"https://{tag}-quiet.example/grant"
    pages |= {
        own: html(f"{tag} Volta Grant"),
        repeat: html(f"{tag} Volta Grant 2027"),
        news: html(
            f"{tag} Keta Lagoon Award", f'<a href="{official}">Official website</a>'
        ),
        official: html(f"{tag} Keta Lagoon Award"),
        closed: html(f"{tag} Closed Grant", deadline="30 April 2024"),
        unanswered: html(f"{tag} Bosomtwe Lake Award"),
    }
    results += [
        {"url": u, "title": "Research grant", "snippet": ""}
        for u in (own, repeat, news, closed, unanswered)
    ]
    entries[own] = entry(own, f"{tag} Volta Grant")
    entries[own]["opportunity"] = json.dumps(entries[own]["opportunity"])
    entries[repeat] = entry(repeat, f"{tag} Volta Grant")
    entries[news] = entry(news, f"{tag} Keta Lagoon Award", official=False)

    async def check():
        async with SessionLocal() as session:
            scan, task = await scan_once(session)
            rows = (
                (
                    await session.execute(
                        select(Opportunity).where(Opportunity.scan_id == scan.id)
                    )
                )
                .scalars()
                .all()
            )
            assert {r.source_url for r in rows} == {own, official, unanswered} or {
                r.source_url for r in rows
            } == {repeat, official, unanswered}
            found = {
                c.url: c
                for c in (
                    await session.execute(
                        select(CrawlCandidate).where(CrawlCandidate.url.contains(tag))
                    )
                ).scalars()
            }
            assert found[closed].status == "closed"
            assert sorted([found[own].status, found[repeat].status]) == [
                "extracted",
                "new",
            ]
            assert all(c.claim_token is None for c in found.values())
            names = [name for name, _ in calls]
            assert names.count("return_queries") == 1
            assert names.count("extract_opportunities") == 1
            assert names.count("extract_opportunity") == 1
            assert calls[0][1]["focus_notes"] == "field work"
            assert task.input_tokens == 300 and task.metrics["saved"] == 3
            assert task.metrics["repeats"] == 1
            assert "Saved: " in task.final_text

    asyncio.run(check())


def test_a_batch_scan_leaves_other_listing_types_for_later(world):
    pages, results, entries, _ = world
    page = f"https://{uuid.uuid4().hex}.example/grant"
    pages[page] = html("Densu River Grant")
    results.append({"url": page, "title": "Research grant", "snippet": ""})
    entries[page] = entry(page, "Densu River Grant")

    async def check():
        async with SessionLocal() as session:
            _, task = await scan_once(session, kinds=["fellowship"])
            assert not task.metrics.get("saved")
            row = (
                await session.execute(
                    select(CrawlCandidate).where(CrawlCandidate.url == page)
                )
            ).scalar_one()
            assert row.status == "new" and row.claim_token is None

    asyncio.run(check())


def test_same_call_matches_reposts_not_sibling_schemes():
    def words(title):
        return title_words(title, "Ghana")

    assert same_call(
        words("Echoing Green Fellowship 2027 | Opplore"),
        words("Echoing Green Talent Platform 2027"),
    )
    assert not same_call(
        words("Wellcome Career Development Awards"),
        words("Wellcome Early-Career Awards"),
    )
    assert not same_call(
        words("Scholarships in Ghana 2027"), words("Grants in Ghana 2027")
    )


def test_group_keeps_the_best_ranked_page_of_a_call():
    items = [
        (None, Page(url=u, title=t), "", 0)
        for u, t in (("a", "Echoing Green Fellowship"), ("b", "Echoing Green 2027"))
    ]
    first, repeats = group(items, "Ghana")
    assert [i[1].url for i in first] == ["a"] and [i[1].url for i in repeats] == ["b"]


def test_focused_text_keeps_late_deadlines_and_drops_filler():
    filler = "\n".join(f"Our history, part {i}, told at length." for i in range(400))
    page = Page(
        url="https://x.example",
        text=f"Award\n{filler}\nDeadline: 30 April 2027\n{filler}",
    )
    short = extraction.focused_text(page, "Ghana")
    assert "30 April 2027" in short and len(short) < 4500


def test_read_entry_trims_times_and_refuses_broken_answers():
    raw = entry("https://x.example", "Award")
    raw["opportunity"]["deadline"] = "2027-04-30T23:59:00+00:00"
    _, official, result = extraction.read_entry(raw)
    assert official and result.opportunity.deadline == "2027-04-30"
    assert extraction.read_entry({**raw, "opportunity": '{"title": '}) is None or (
        extraction.read_entry({**raw, "opportunity": '{"title": '})[2].opportunity
        is None
    )
    assert extraction.read_entry("not json") is None


def test_the_screen_rejects_a_page_only_when_both_call_answers_are_no():
    from types import SimpleNamespace

    from api.opportunities.screening import decide

    def answers(page, apply):
        return {
            k: SimpleNamespace(choice=v, confidence=0.9)
            for k, v in (("page", page), ("apply", apply))
        }

    assert decide(answers("general", "no"), "startup", 0.85).skip == "not_one_call"
    assert decide(answers("general", "yes"), "startup", 0.85).skip is None
    assert decide(answers("one_call", "no"), "startup", 0.85).skip is None


def test_the_same_title_and_deadline_under_another_organization_is_listed_already(
    world,
):
    pages, results, entries, _ = world
    tag = "q" + uuid.uuid4().hex[:8]
    urls = [f"https://{tag}-{n}.example/grant" for n in ("one", "two")]
    for number, page in enumerate(urls):
        pages[page] = html(f"{tag} Ankobra River Grant {'x' * number}")
        entries[page] = entry(page, f"{tag} Ankobra River Grant")
    entries[urls[1]]["opportunity"]["organization"] = "Accra Fund with the Ministry"

    async def check():
        async with SessionLocal() as session:
            for page in urls:
                results[:] = [{"url": page, "title": "Research grant", "snippet": ""}]
                _, task = await scan_once(session)
            assert not task.metrics.get("saved")
            row = (
                await session.execute(
                    select(CrawlCandidate).where(CrawlCandidate.url == urls[1])
                )
            ).scalar_one()
            assert row.status == "duplicate"

    asyncio.run(check())
