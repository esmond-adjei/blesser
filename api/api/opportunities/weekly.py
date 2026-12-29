"""The weekly WhatsApp post: what closes soonest, a signed picture link and the message."""

import base64
import hashlib
import hmac
import json
import re
import zlib
from datetime import date, timedelta

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import BadRequestError
from api.core.time import utcnow_naive
from api.opportunities import share
from api.opportunities.models import Opportunity

PICKS = 5
NAME_LIMIT = 48
TITLE_LIMIT = 28
SHAPES = ("square", "story")
#: Keep in step with DESIGN_VERSION in site/src/lib/share/render.ts.
IMAGE_DESIGN = share.IMAGE_DESIGN
_WHO = {"startup": "Startups", "research": "Researchers", "student": "Students"}
_LOOSE_ENDS = {
    "a",
    "an",
    "and",
    "at",
    "by",
    "for",
    "from",
    "in",
    "of",
    "on",
    "or",
    "the",
    "to",
    "under",
    "with",
}
_MAC_BYTES = 12
_TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{20,1500}$")


class WeeklyChoice(BaseModel):
    id: str
    title: str
    name: str
    who: str
    deadline_date: date


class WeeklyPick(BaseModel):
    id: str
    name: str = Field(min_length=1, max_length=NAME_LIMIT)


class WeeklyRequest(BaseModel):
    title: str = Field(min_length=1, max_length=TITLE_LIMIT)
    items: list[WeeklyPick] = Field(min_length=1, max_length=PICKS)


class WeeklyPost(BaseModel):
    square: str
    story: str
    message: str


class WeeklyItem(BaseModel):
    name: str
    who: str
    date: date


class WeeklyCard(BaseModel):
    title: str
    items: list[WeeklyItem]


def short_name(title: str) -> str:
    """A starting point for staff to edit: no brackets, years or subtitle."""
    text = re.sub(r"\([^)]*\)", " ", title)
    text = re.sub(r"\b20\d\d(\s*[/–-]\s*(20)?\d\d)?\b", " ", text)
    text = re.split(r":\s|\s[–—-]\s", text)[0]
    text = re.sub(r"\s+", " ", text).strip(" ,;:.-–—/")
    text = text or title
    if len(text) <= NAME_LIMIT:
        return text
    words = share.clip(text, NAME_LIMIT).rstrip("…").split()
    while len(words) > 1 and words[-1].lower() in _LOOSE_ENDS:
        words.pop()
    return " ".join(words)


def _open(today: date):
    return (
        select(Opportunity)
        .where(
            Opportunity.status == "published",
            Opportunity.audience == "public",
            Opportunity.rolling.is_not(True),
            Opportunity.deadline_date > today,
        )
        .order_by(Opportunity.deadline_date, Opportunity.title)
    )


async def choices(session: AsyncSession, limit: int = 30) -> list[WeeklyChoice]:
    # From the day after tomorrow, so readers have time to act.
    after = utcnow_naive().date() + timedelta(days=1)
    rows = (await session.scalars(_open(after).limit(limit))).all()
    return [
        WeeklyChoice(
            id=r.id,
            title=r.title,
            name=short_name(r.title),
            who=_WHO.get(r.category, ""),
            deadline_date=r.deadline_date,
        )
        for r in rows
    ]


def _key() -> bytes:
    return hashlib.sha256(b"weekly:" + share._key()).digest()


def make_token(card: WeeklyCard) -> str:
    raw = json.dumps(
        [card.title, [[i.name, i.who, i.date.isoformat()] for i in card.items]],
        ensure_ascii=False,
        separators=(",", ":"),
    )
    body = zlib.compress(raw.encode(), 9)
    mac = hmac.new(_key(), body, hashlib.sha256).digest()[:_MAC_BYTES]
    return base64.urlsafe_b64encode(body + mac).rstrip(b"=").decode()


def read_token(token: str) -> WeeklyCard | None:
    if not _TOKEN_RE.match(token):
        return None
    try:
        raw = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4))
    except ValueError:
        return None
    body, mac = raw[:-_MAC_BYTES], raw[-_MAC_BYTES:]
    expected = hmac.new(_key(), body, hashlib.sha256).digest()[:_MAC_BYTES]
    if not hmac.compare_digest(mac, expected):
        return None
    title, items = json.loads(zlib.decompress(body))
    return WeeklyCard(
        title=title,
        items=[
            WeeklyItem(name=n, who=w, date=date.fromisoformat(d)) for n, w, d in items
        ],
    )


_NUMBERS = ("One", "Two", "Three", "Four", "Five")


def message(items: list[WeeklyItem], site: str) -> str:
    last = f"{items[-1].date.day} {items[-1].date:%B}"
    if len(items) == 1:
        opening = f"Could this be yours? It closes on {last}:"
    else:
        count = _NUMBERS[len(items) - 1]
        opening = (
            f"Which of these could be yours? {count} opportunities close by {last}:"
        )
    lines = [f"*{i.date.day} {i.date:%b}* {i.name}" for i in items]
    return "\n".join(
        [opening, "", *lines, "", f"See who can apply and how: {site}/opportunities"]
    )


async def post(session: AsyncSession, req: WeeklyRequest) -> WeeklyPost:
    title = share._squash(req.title)
    if not title:
        raise BadRequestError("Give the picture a headline.")
    today = utcnow_naive().date()
    names = {p.id: share._squash(p.name) for p in req.items}
    if not all(names.values()) or len(names) != len(req.items):
        raise BadRequestError("Give each opportunity a name, and pick it only once.")
    rows = (await session.scalars(_open(today).where(Opportunity.id.in_(names)))).all()
    if len(rows) != len(names):
        raise BadRequestError(
            "One of these has closed or is no longer public. Pick another."
        )
    items = [
        WeeklyItem(name=names[r.id], who=_WHO.get(r.category, ""), date=r.deadline_date)
        for r in rows
    ]
    site = share._site()
    base = f"{site}/share/weekly/{make_token(WeeklyCard(title=title, items=items))}"
    return WeeklyPost(
        **{s: f"{base}/{s}.png?v={IMAGE_DESIGN}" for s in SHAPES},
        message=message(items, site),
    )
