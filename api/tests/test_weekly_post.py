import asyncio
from datetime import date, timedelta

import pytest
from sqlalchemy import delete

from api.core.config import settings
from api.core.db import SessionLocal
from api.core.exceptions import BadRequestError
from api.core.time import utcnow_naive
from api.opportunities import share, weekly
from api.opportunities.models import Opportunity


def _run(fn):
    async def go():
        async with SessionLocal() as session:
            return await fn(session)

    return asyncio.run(go())


@pytest.fixture(autouse=True)
def rows(monkeypatch):
    monkeypatch.setattr(settings, "site_url", "https://blesser.example")
    today = utcnow_naive().date()

    async def seed(session):
        await session.execute(delete(Opportunity))
        base = {
            "kind": "grant",
            "category": "student",
            "status": "published",
            "audience": "public",
        }
        for key, days, extra in (
            ("late", 20, {}),
            ("soon", 4, {}),
            ("tomorrow", 1, {}),
            ("members", 5, {"audience": "members"}),
            ("review", 5, {"status": "in_review"}),
            ("rolling", 6, {"rolling": True}),
        ):
            session.add(
                Opportunity(
                    id=key,
                    slug=key,
                    title=f"{key.title()} Award 2027/2028",
                    dedupe_key=key,
                    deadline_date=today + timedelta(days=days),
                    **{**base, **extra},
                )
            )
        await session.commit()

    async def wipe(session):
        await session.execute(delete(Opportunity))
        await session.commit()

    _run(seed)
    yield
    _run(wipe)


def test_choices_are_public_open_and_soonest_first():
    found = _run(weekly.choices)
    assert [c.id for c in found] == ["soon", "late"]
    assert found[0].name == "Soon Award"


def test_post_signs_the_picture_and_writes_the_message():
    req = weekly.WeeklyRequest(
        title=" Still  time ",
        items=[
            {"id": "late", "name": "Late one"},
            {"id": "soon", "name": " Soon  one "},
        ],
    )
    post = _run(lambda s: weekly.post(s, req))
    token = post.square.split("/share/weekly/")[1].split("/")[0]
    card = weekly.read_token(token)
    assert card.title == "Still time"
    assert [i.name for i in card.items] == ["Soon one", "Late one"]
    flipped = "A" if token[10] != "A" else "B"
    assert weekly.read_token(token[:10] + flipped + token[11:]) is None
    assert "Two opportunities close by" in post.message
    assert post.message.endswith("https://blesser.example/opportunities")


@pytest.mark.parametrize("key", ["members", "review", "rolling", "missing"])
def test_post_refuses_what_readers_cannot_open(key):
    req = weekly.WeeklyRequest(title="Still time", items=[{"id": key, "name": "x"}])
    with pytest.raises(BadRequestError):
        _run(lambda s: weekly.post(s, req))


@pytest.mark.parametrize(
    "title,name",
    [
        (
            "British Council GREAT Scholarship – University of Kent",
            "British Council GREAT Scholarship",
        ),
        ("AEIP Thematic Challenge: AI in Science", "AEIP Thematic Challenge"),
        ("CEGA Fellowship Program 2027/2028", "CEGA Fellowship Program"),
        ("2027", "2027"),
        (
            "2027/2029 Erasmus Mundus Master's Scholarship in Journalism, Media",
            "Erasmus Mundus Master's Scholarship",
        ),
    ],
)
def test_short_name(title, name):
    assert weekly.short_name(title) == name


def test_five_long_names_fit_in_a_token():
    items = [
        weekly.WeeklyItem(
            name=f"{i}" + "ɛŋ" * 23, who="Researchers", date=date(2027, 1, i + 1)
        )
        for i in range(5)
    ]
    card = weekly.WeeklyCard(title="ɛŋ" * 14, items=items)
    assert weekly.read_token(weekly.make_token(card)) == card


def test_image_design_matches_the_site():
    from pathlib import Path

    render = (
        Path(__file__).resolve().parents[2] / "site/src/lib/share/render.ts"
    ).read_text()
    assert f'DESIGN_VERSION = "{share.IMAGE_DESIGN}"' in render
