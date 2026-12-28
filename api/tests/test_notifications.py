"""Delivery tests use their own accounts so the shared test user's rows never mix in; push is stubbed at `push.send_web_push`."""

import asyncio
import uuid
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from api.applications.dates import parse_deadline
from api.applications.models import Application
from api.auth import models as auth_models
from api.core import mailer
from api.core.config import settings
from api.core.db import SessionLocal
from api.core.time import utcnow_naive
from api.main import app
from api.notifications import deadlines, delivery, events, push, service
from api.notifications.models import (
    Notification,
    NotificationPreference,
    PushSubscription,
)
from api.scans import queue as scan_queue
from api.scans.models import Scan, ScanTask, TaskStatus
from api.scans.service import note_tasks_drained
from tests.conftest import TEST_USER_ID

SECRET_FOCUS = "my private focus notes"


def _run(coro):
    return asyncio.run(coro)


def _at(*parts: int) -> datetime:
    """Naive UTC, like the database columns."""
    return datetime(*parts, tzinfo=UTC).replace(tzinfo=None)


def _new_user(verified: bool = True, **prefs) -> str:
    user_id = f"notif-{uuid.uuid4().hex[:12]}"

    async def setup():
        async with SessionLocal() as session:
            session.add(
                auth_models.User(
                    id=user_id,
                    email=f"{user_id}@example.com",
                    password_hash="x",
                    email_verified_at=_at(2026, 1, 1) if verified else None,
                )
            )
            await session.flush()
            if prefs:
                session.add(NotificationPreference(user_id=user_id, channels={}, **prefs))
            await session.commit()

    _run(setup())
    return user_id


def _new_run(user_id: str, status: str = "running") -> str:
    async def setup():
        async with SessionLocal() as session:
            run = Scan(
                user_id=user_id,
                region="Ghana",
                categories=["startup"],
                focus=SECRET_FOCUS,
                status=status,
                kind="member",
            )
            session.add(run)
            await session.commit()
            return run.id

    return _run(setup())


def _subscribe(user_id: str, n: int = 1) -> list[str]:
    async def setup():
        async with SessionLocal() as session:
            endpoints = []
            for _ in range(n):
                endpoint = f"https://push.example.com/{uuid.uuid4().hex}"
                session.add(
                    PushSubscription(user_id=user_id, endpoint=endpoint, p256dh="k", auth="a")
                )
                endpoints.append(endpoint)
            await session.commit()
            return endpoints

    return _run(setup())


def _rows(user_id: str, kind: str | None = None) -> list[Notification]:
    async def fetch():
        async with SessionLocal() as session:
            stmt = select(Notification).where(Notification.user_id == user_id)
            if kind:
                stmt = stmt.where(Notification.kind == kind)
            return (await session.execute(stmt.order_by(Notification.created_at))).scalars().all()

    return _run(fetch())


@pytest.fixture
def pushes(monkeypatch):
    """Stub the push sender; `statuses` maps endpoint -> HTTP status."""
    monkeypatch.setattr(settings, "vapid_public_key", "BPublicKeyForTests")
    monkeypatch.setattr(settings, "vapid_private_key", "private-key-for-tests")
    sent: list[dict] = []
    statuses: dict[str, int] = {}

    async def fake_send(endpoint, p256dh, auth, payload):
        sent.append({"endpoint": endpoint, "payload": payload})
        return statuses.get(endpoint, 201)

    monkeypatch.setattr(push, "send_web_push", fake_send)
    return sent, statuses


def _to(sent: list[dict], endpoints) -> list[dict]:
    """Pushes to these endpoints only (a pass delivers every account's rows)."""
    return [s for s in sent if s["endpoint"] in set(endpoints)]


def _deliver(now: datetime | None = None) -> int:
    async def go():
        async with SessionLocal() as session:
            return await delivery.deliver_pending(session, now=now)

    return _run(go())


def _notify(user_id: str, key: str, kind: str = "scan_finished", **kw) -> bool:
    async def go():
        async with SessionLocal() as session:
            created = await service.notify(
                session,
                user_id=user_id,
                kind=kind,
                title=kw.get("title", "Scan finished"),
                body=kw.get("body", "Your run finished."),
                link=kw.get("link", "/runs/x"),
                dedupe_key=key,
            )
            await session.commit()
            return created

    return _run(go())


def test_dedupe_key_is_unique_per_account():
    alice, bob = _new_user(), _new_user()
    assert _notify(alice, "run:1:done:3") is True
    assert _notify(alice, "run:1:done:3") is False
    assert _notify(bob, "run:1:done:3") is True
    assert len(_rows(alice)) == 1
    assert len(_rows(bob)) == 1


def test_rolled_back_cause_leaves_no_notification():
    user = _new_user()

    async def go():
        async with SessionLocal() as session:
            await service.notify(
                session, user_id=user, kind="scan_finished", title="t", dedupe_key="rollback"
            )
            await session.rollback()

    _run(go())
    assert _rows(user) == []


def test_preferences_turn_channels_off(pushes):
    sent, _ = pushes
    user = _new_user()
    mine = _subscribe(user)

    async def set_prefs():
        async with SessionLocal() as session:
            await service.update_prefs(
                session,
                user,
                {"channels": {"scan_finished": {"push": False}, "scan_attention": {"inbox": False}}},
            )

    _run(set_prefs())
    _notify(user, "a", kind="scan_finished")
    _notify(user, "b", kind="scan_attention", title="Scan needs attention")
    _deliver()
    assert _to(sent, mine) == []
    rows = {r.kind: r for r in _rows(user)}
    assert rows["scan_finished"].delivery == "none"
    assert rows["scan_attention"].in_inbox is False

    async def inbox():
        async with SessionLocal() as session:
            return await service.list_inbox(session, user)

    listed = _run(inbox())
    assert [i["kind"] for i in listed["items"]] == ["scan_finished"]
    assert listed["unread"] == 1


def test_defaults_push_for_scan_finished_but_not_scan_attention(pushes):
    sent, _ = pushes
    user = _new_user()
    mine = _subscribe(user)
    _notify(user, "a", kind="scan_finished")
    _notify(user, "b", kind="scan_attention")
    _deliver()
    assert [s["payload"]["kind"] for s in _to(sent, mine)] == ["scan_finished"]


def test_preferences_api_round_trip_and_validation():
    client = TestClient(app)
    got = client.get("/api/notifications/preferences")
    assert got.status_code == 200, got.text
    kinds = {k["kind"]: k for k in got.json()["kinds"]}
    assert kinds["deadline"]["channels"] == {"inbox": True, "push": True, "email": True}
    assert kinds["scan_attention"]["channels"]["push"] is False
    assert "test" not in kinds

    patched = client.patch(
        "/api/notifications/preferences",
        json={
            "channels": {"deadline": {"email": False}},
            "quiet_start": "22:00",
            "quiet_end": "07:30",
            "timezone": "Europe/Berlin",
        },
    )
    assert patched.status_code == 200, patched.text
    body = patched.json()
    deadline = next(k for k in body["kinds"] if k["kind"] == "deadline")
    assert deadline["channels"] == {"inbox": True, "push": True, "email": False}
    assert (body["quiet_start"], body["quiet_end"], body["timezone"]) == (
        "22:00",
        "07:30",
        "Europe/Berlin",
    )
    assert client.patch("/api/notifications/preferences", json={"quiet_start": "25:00"}).status_code == 422
    assert client.patch("/api/notifications/preferences", json={"timezone": "Mars/Base"}).status_code == 422
    client.patch("/api/notifications/preferences", json={"quiet_start": "", "quiet_end": ""})


def test_quiet_hours_window_in_the_users_timezone():
    prefs = NotificationPreference(quiet_start="22:00", quiet_end="07:00", timezone="Asia/Tokyo")
    # 14:00 UTC is 23:00 in Tokyo: quiet.
    assert service.in_quiet_hours(prefs, _at(2026, 10, 20, 14, 0)) is True
    # 23:00 UTC is 08:00 in Tokyo: not quiet.
    assert service.in_quiet_hours(prefs, _at(2026, 10, 20, 23, 0)) is False
    daytime = NotificationPreference(quiet_start="09:00", quiet_end="17:00", timezone="UTC")
    assert service.in_quiet_hours(daytime, _at(2026, 10, 20, 12, 0)) is True
    assert service.in_quiet_hours(daytime, _at(2026, 10, 20, 17, 0)) is False
    assert service.in_quiet_hours(None, _at(2026, 10, 20, 12, 0)) is False
    assert service.in_quiet_hours(NotificationPreference(), _at(2026, 10, 20, 12, 0)) is False


def test_quiet_hours_hold_push_until_the_window_ends(pushes):
    sent, _ = pushes
    user = _new_user(quiet_start="22:00", quiet_end="07:00", timezone="UTC")
    mine = _subscribe(user)
    _notify(user, "quiet")
    _deliver(now=_at(2026, 10, 20, 23, 30))
    assert _to(sent, mine) == []
    assert _rows(user)[0].delivered_at is None
    _deliver(now=_at(2026, 10, 21, 7, 5))
    assert len(_to(sent, mine)) == 1
    assert _rows(user)[0].delivery == "push"


def test_push_reaches_every_device_and_410_removes_the_subscription(pushes):
    sent, statuses = pushes
    user = _new_user()
    alive, gone, missing = _subscribe(user, 3)
    statuses[gone] = 410
    statuses[missing] = 404
    _notify(user, "every-device")
    _deliver()
    assert {s["endpoint"] for s in _to(sent, [alive, gone, missing])} == {alive, gone, missing}

    async def remaining():
        async with SessionLocal() as session:
            return (
                await session.execute(select(PushSubscription).where(PushSubscription.user_id == user))
            ).scalars().all()

    subs = _run(remaining())
    assert [s.endpoint for s in subs] == [alive]
    assert subs[0].last_ok_at is not None


def test_push_is_a_no_op_without_vapid_keys(monkeypatch, capsys):
    monkeypatch.setattr(settings, "vapid_public_key", "")
    monkeypatch.setattr(settings, "vapid_private_key", "")
    monkeypatch.setattr(push, "_warned", False)
    called = []

    async def fake_send(*args):
        called.append(args)
        return 201

    monkeypatch.setattr(push, "send_web_push", fake_send)
    user = _new_user()
    _subscribe(user)
    _notify(user, "no-keys")
    _deliver()
    assert called == []
    assert _rows(user)[0].delivery == "none"
    assert "push is off" in capsys.readouterr().out


def test_hourly_cap_keeps_the_rest_in_the_inbox(pushes, monkeypatch):
    sent, _ = pushes
    monkeypatch.setattr(settings, "notification_hourly_cap", 2)
    user = _new_user()
    mine = _subscribe(user)
    for i in range(4):
        _notify(user, f"cap-{i}")
    _deliver()
    assert len(_to(sent, mine)) == 2
    assert sorted(r.delivery for r in _rows(user)) == ["capped", "capped", "push", "push"]


def test_push_payload_says_what_happened_and_links_only(pushes):
    """The payload carries no focus text."""
    sent, _ = pushes
    user = _new_user()
    mine = _subscribe(user)
    run_id = _new_run(user)

    async def fire():
        async with SessionLocal() as session:
            run = await session.get(Scan, run_id)
            await events.scan_finished(session, run)
            await events.scan_attention(session, run)
            await session.commit()

    _run(fire())
    with_push = {"scan_finished"}
    _deliver()
    sent = _to(sent, mine)
    assert {s["payload"]["kind"] for s in sent} == with_push
    for item in sent:
        payload = item["payload"]
        assert set(payload) == {"id", "kind", "title", "body", "link"}
        assert payload["link"] == f"/scans/{run_id}"
        assert SECRET_FOCUS not in str(payload)
    finished = next(s["payload"] for s in sent if s["payload"]["kind"] == "scan_finished")
    assert finished["body"] == "Your opportunity scan in Ghana didn't find anything that fits yet."


def test_test_endpoint_without_keys_reports_push_disabled(monkeypatch):
    monkeypatch.setattr(settings, "vapid_public_key", "")
    monkeypatch.setattr(settings, "vapid_private_key", "")
    client = TestClient(app)
    config = client.get("/api/notifications/push/config").json()
    assert config == {"enabled": False, "public_key": None}
    resp = client.post("/api/notifications/test")
    assert resp.status_code == 200, resp.text
    assert resp.json()["push_enabled"] is False
    assert resp.json()["pushed"] == 0
    inbox = client.get("/api/notifications").json()
    assert inbox["items"][0]["kind"] == "test"


def test_test_email_goes_to_the_verified_address():
    resp = TestClient(app).post("/api/notifications/test-email")
    assert resp.status_code == 200, resp.text
    assert resp.json() == {"to": "test@example.com", "sent": True, "backend": "console"}
    assert mailer.outbox[-1].to == "test@example.com"


def test_subscription_routes_and_inbox_read(pushes):
    sent, _ = pushes
    client = TestClient(app)
    endpoint = f"https://push.example.com/{uuid.uuid4().hex}"
    body = {"endpoint": endpoint, "keys": {"p256dh": "key", "auth": "secret"}}
    assert client.post(
        "/api/notifications/push/subscriptions",
        json={**body, "endpoint": "http://insecure.example.com/x"},
    ).status_code == 422
    resp = client.post("/api/notifications/push/subscriptions", json=body)
    assert resp.status_code == 200, resp.text
    client.post("/api/notifications/push/subscriptions", json={**body, "keys": {"p256dh": "k2", "auth": "a2"}})
    listed = client.get("/api/notifications/push/subscriptions").json()
    assert [s["endpoint"] for s in listed].count(endpoint) == 1

    tested = client.post("/api/notifications/test").json()
    assert tested["push_enabled"] is True
    assert tested["pushed"] >= 1
    assert any(s["endpoint"] == endpoint for s in sent)

    inbox = client.get("/api/notifications").json()
    first = inbox["items"][0]
    assert first["read_at"] is None
    assert client.post(f"/api/notifications/{first['id']}/read").json() == {"marked": 1}
    client.post("/api/notifications/read-all")
    assert client.get("/api/notifications").json()["unread"] == 0

    removed = client.request(
        "DELETE", "/api/notifications/push/subscriptions", json={"endpoint": endpoint}
    )
    assert removed.json() == {"removed": 1}


def _fake_claim_for(run_id):
    async def fake_claim(session, scan_id=None):
        task = (
            (
                await session.execute(
                    select(ScanTask)
                    .join(Scan, ScanTask.scan_id == Scan.id)
                    .where(
                        ScanTask.scan_id == run_id,
                        ScanTask.status == TaskStatus.pending,
                        Scan.status == "running",
                    )
                    .order_by(ScanTask.created_at)
                    .limit(1)
                )
            )
            .scalars()
            .first()
        )
        if task is None:
            return None
        task.status = TaskStatus.running
        task.attempt = (task.attempt or 0) + 1
        await session.commit()
        return task

    return fake_claim


async def _ok_handler(session, task, run, on_event=None, resume_messages=None, on_checkpoint=None):
    return {"turns": 1, "final_text": "ok", "usage": {}}


def _add_tasks(run_id: str, user_id: str, task_type: str, n: int = 1) -> None:
    async def setup():
        async with SessionLocal() as session:
            for _ in range(n):
                session.add(
                    ScanTask(
                        user_id=user_id, scan_id=run_id, task_type=task_type, status=TaskStatus.pending
                    )
                )
            await session.commit()

    _run(setup())


def test_finishing_a_scan_notifies_once_with_a_link(monkeypatch, pushes):
    sent, _ = pushes
    user = _new_user()
    mine = _subscribe(user, 2)
    run_id = _new_run(user)
    _add_tasks(run_id, user, "discover_opportunities", 2)
    monkeypatch.setitem(scan_queue.TASK_HANDLERS, "discover_opportunities", _ok_handler)
    monkeypatch.setattr(scan_queue, "claim_next_task", _fake_claim_for(run_id))
    assert _run(scan_queue.process_one()) is True
    assert _rows(user, "scan_finished") == []
    assert _run(scan_queue.process_one()) is True
    finished = _rows(user, "scan_finished")
    assert len(finished) == 1
    assert finished[0].link == f"/scans/{run_id}"

    async def drain_again():
        async with SessionLocal() as session:
            run = await session.get(Scan, run_id)
            run.status = "running"
            await note_tasks_drained(session, run_id)
            await session.commit()

    _run(drain_again())
    assert len(_rows(user, "scan_finished")) == 1
    _deliver()
    assert {s["endpoint"] for s in _to(sent, mine)} == set(mine)
    assert all(s["payload"]["link"] == f"/scans/{run_id}" for s in _to(sent, mine))


def test_task_failing_for_good_asks_for_attention_once_a_day(monkeypatch):
    user = _new_user()
    run_id = _new_run(user)
    _add_tasks(run_id, user, "discover_opportunities", 3)

    async def boom(session, task, run, on_event=None, resume_messages=None, on_checkpoint=None):
        raise RuntimeError("broken page")

    monkeypatch.setitem(scan_queue.TASK_HANDLERS, "discover_opportunities", boom)
    monkeypatch.setattr(scan_queue, "claim_next_task", _fake_claim_for(run_id))
    for _ in range(3):
        _run(scan_queue.process_one())
    assert len(_rows(user, "scan_attention")) == 1
    assert _rows(user, "scan_attention")[0].link == f"/scans/{run_id}"


def test_parse_deadline_only_accepts_unambiguous_dates():
    assert parse_deadline("2026-12-15") == date(2026, 12, 15)
    assert parse_deadline("15 December 2026") == date(2026, 12, 15)
    assert parse_deadline("Dec 15, 2026") == date(2026, 12, 15)
    assert parse_deadline("December 1st 2026") == date(2026, 12, 1)
    assert parse_deadline("25/12/2026") == date(2026, 12, 25)
    assert parse_deadline("12/25/2026") == date(2026, 12, 25)
    assert parse_deadline("03/04/2026") is None
    assert parse_deadline("rolling admissions") is None
    assert parse_deadline("mid-December") is None
    assert parse_deadline("2026-02-30") is None
    assert parse_deadline("") is None


def test_tracker_form_sets_deadline_date():
    client = TestClient(app)
    created = client.post(
        "/api/applications",
        json={"title": f"Deadline Grant {uuid.uuid4().hex[:6]}", "deadline": "2026-12-01"},
    ).json()
    assert created["deadline_date"] == "2026-12-01"
    patched = client.patch(
        f"/api/applications/{created['id']}", json={"deadline": "sometime in winter"}
    ).json()
    assert patched["deadline_date"] is None
    explicit = client.patch(
        f"/api/applications/{created['id']}", json={"deadline_date": "2027-01-10"}
    ).json()
    assert explicit["deadline_date"] == "2027-01-10"
    client.delete(f"/api/applications/{created['id']}")


def _application(user_id: str, deadline: date, status: str = "preparing") -> str:
    async def setup():
        async with SessionLocal() as session:
            row = Application(
                user_id=user_id,
                title="Reminder Fellowship",
                organization="Test Foundation",
                deadline=deadline.isoformat(),
                deadline_date=deadline,
                status=status,
            )
            session.add(row)
            await session.commit()
            return row.id

    return _run(setup())


def _check(now: datetime) -> int:
    async def go():
        async with SessionLocal() as session:
            return await deadlines.check_deadlines(session, now=now)

    return _run(go())


def test_deadline_reminders_fire_once_per_threshold():
    user = _new_user(timezone="UTC")
    now = _at(2026, 11, 1, 9, 0)
    app_id = _application(user, date(2026, 11, 8))  # 7 days out
    _check(now)
    _check(now + timedelta(hours=1))
    rows = [r for r in _rows(user, "deadline") if r.entity_id == app_id]
    assert len(rows) == 1
    assert rows[0].title == "Application deadline in 7 days"
    assert rows[0].link == f"/applications/{app_id}"
    # Six days out belongs to the 7-day reminder already sent.
    _check(now + timedelta(days=1))
    assert len([r for r in _rows(user, "deadline") if r.entity_id == app_id]) == 1
    _check(now + timedelta(days=6))
    titles = [r.title for r in _rows(user, "deadline") if r.entity_id == app_id]
    assert titles == ["Application deadline in 7 days", "Application deadline tomorrow"]


def test_deadline_days_count_in_the_users_timezone():
    tokyo = _new_user(timezone="Asia/Tokyo")
    app_id = _application(tokyo, date(2026, 11, 3))
    # 23:30 UTC on Nov 1 is 08:30 on Nov 2 in Tokyo: due tomorrow there.
    _check(_at(2026, 11, 1, 23, 30))
    rows = [r for r in _rows(tokyo, "deadline") if r.entity_id == app_id]
    assert [r.title for r in rows] == ["Application deadline tomorrow"]

    # Nothing before 08:00 local.
    early = _new_user(timezone="UTC")
    early_app = _application(early, date(2026, 11, 2))
    _check(_at(2026, 11, 1, 6, 0))
    assert [r for r in _rows(early, "deadline") if r.entity_id == early_app] == []


def test_deadline_reminders_stop_once_submitted():
    user = _new_user(timezone="UTC")
    submitted = _application(user, date(2026, 11, 8), status="submitted")
    _check(_at(2026, 11, 1, 9, 0))
    assert [r for r in _rows(user, "deadline") if r.entity_id == submitted] == []


def test_deadline_email_to_verified_address_with_unsubscribe(monkeypatch):
    monkeypatch.setattr(settings, "vapid_public_key", "")
    mailer.outbox.clear()
    user = _new_user(timezone="UTC")
    unverified = _new_user(verified=False, timezone="UTC")
    _application(user, date(2026, 11, 2))
    _application(unverified, date(2026, 11, 2))
    _check(_at(2026, 11, 1, 9, 0))
    _deliver(now=_at(2026, 11, 1, 9, 1))
    to_user = [m for m in mailer.outbox if m.to == f"{user}@example.com"]
    assert len(to_user) == 1
    assert "/applications/" in to_user[0].text
    assert not [m for m in mailer.outbox if m.to == f"{unverified}@example.com"]

    link = next(line for line in to_user[0].text.splitlines() if "unsubscribe?token=" in line)
    token = link.split("token=", 1)[1].strip()
    client = TestClient(app)
    resp = client.post("/api/notifications/unsubscribe", json={"token": token})
    assert resp.status_code == 200, resp.text
    assert resp.json()["kind"] == "deadline"

    async def prefs():
        async with SessionLocal() as session:
            return service.channels_for(await service.get_prefs(session, user), "deadline")

    assert _run(prefs())["email"] is False
    assert client.post("/api/notifications/unsubscribe", json={"token": "forged"}).status_code == 400


def test_daily_digest_lists_unread_once_a_day():
    mailer.outbox.clear()
    user = _new_user(timezone="UTC", email_digest=True)
    _notify(user, "digest-1", kind="scan_attention", title="Scan needs attention")
    now = utcnow_naive().replace(hour=9)

    async def go(at):
        async with SessionLocal() as session:
            return await deadlines.send_digests(session, now=at)

    _run(go(now))
    _run(go(now + timedelta(minutes=5)))
    mails = [m for m in mailer.outbox if m.to == f"{user}@example.com"]
    assert len(mails) == 1
    assert "Scan needs attention" in mails[0].text
    assert "notifications/unsubscribe?token=" in mails[0].text


def test_older_pages_delete_and_restore():
    client = TestClient(app)
    client.delete("/api/notifications")
    for i in range(35):
        _notify(TEST_USER_ID, f"page-{i}-{uuid.uuid4().hex}")
    first = client.get("/api/notifications").json()
    assert len(first["items"]) == 30 and first["more"] is True
    last = first["items"][-1]["id"]
    older = client.get("/api/notifications", params={"before": last}).json()
    assert len(older["items"]) == 5 and older["more"] is False
    ids = [n["id"] for n in first["items"] + older["items"]]
    assert len(set(ids)) == 35

    gone = client.delete("/api/notifications", params={"ids": [last, ids[0]]}).json()
    assert sorted(gone["ids"]) == sorted([last, ids[0]])
    # A deleted entry still marks its place.
    assert client.get("/api/notifications", params={"before": last}).json() == older | {"unread": 33}
    assert client.post("/api/notifications/restore", json={"ids": gone["ids"]}).json() == {"restored": 2}
    assert [n["id"] for n in client.get("/api/notifications").json()["items"]] == ids[:30]

    cleared = client.delete("/api/notifications").json()
    assert sorted(cleared["ids"]) == sorted(ids)
    assert client.get("/api/notifications").json()["items"] == []


def test_restore_and_paging_ignore_other_accounts():
    client = TestClient(app)
    other = _new_user()
    _notify(other, "theirs")
    theirs = _rows(other)[0].id
    assert client.post("/api/notifications/restore", json={"ids": [theirs]}).json() == {"restored": 0}
    assert client.get("/api/notifications", params={"before": theirs}).status_code == 404


def test_inbox_counts_for_the_shared_test_user():
    client = TestClient(app)
    _notify(TEST_USER_ID, f"shared-{uuid.uuid4().hex}", kind="scan_attention")
    inbox = client.get("/api/notifications")
    assert inbox.status_code == 200, inbox.text
    assert inbox.json()["unread"] >= 1

    async def count():
        async with SessionLocal() as session:
            return (
                await session.execute(
                    select(func.count()).select_from(Notification).where(
                        Notification.user_id == TEST_USER_ID,
                        Notification.in_inbox.is_(True),
                        Notification.read_at.is_(None),
                    )
                )
            ).scalar()

    assert inbox.json()["unread"] == _run(count())


@pytest.mark.real_auth
def test_logout_removes_this_devices_subscription():
    client = TestClient(app)
    email = f"logout-{uuid.uuid4().hex[:8]}@example.edu"
    session_body = client.post(
        "/api/auth/register",
        json={"accept_terms": True, "email": email, "password": "correct-horse-99"},
    ).json()
    headers = {"Authorization": f"Bearer {session_body['tokens']['access_token']}"}
    endpoint = f"https://push.example.com/{uuid.uuid4().hex}"
    other = f"https://push.example.com/{uuid.uuid4().hex}"
    for e in (endpoint, other):
        resp = client.post(
            "/api/notifications/push/subscriptions",
            json={"endpoint": e, "keys": {"p256dh": "k", "auth": "a"}},
            headers=headers,
        )
        assert resp.status_code == 200, resp.text
    out = client.post(
        "/api/auth/logout",
        json={"refresh_token": session_body["tokens"]["refresh_token"], "push_endpoint": endpoint},
    )
    assert out.status_code == 200, out.text

    async def endpoints():
        async with SessionLocal() as session:
            return set(
                (
                    await session.execute(
                        select(PushSubscription.endpoint).where(
                            PushSubscription.user_id == session_body["user"]["id"]
                        )
                    )
                ).scalars()
            )

    assert _run(endpoints()) == {other}


def test_delete_notification_is_scoped_idempotent_and_preserves_delivery(monkeypatch):
    from api.auth import schemas as auth_schemas
    from api.auth.routes import get_current_user

    alice, bob = _new_user(), _new_user()
    _notify(alice, "dismiss-once")
    _notify(bob, "other-account")
    own = _rows(alice)[0]
    other = _rows(bob)[0]
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: auth_schemas.UserOut(
            id=alice, email=f"{alice}@example.com", created_at=_at(2026, 1, 1)
        ),
    )
    client = TestClient(app)
    assert client.delete(f"/api/notifications/{other.id}").json() == {"removed": 0, "ids": []}
    assert client.delete(f"/api/notifications/{own.id}").json() == {"removed": 1, "ids": [own.id]}
    assert client.delete(f"/api/notifications/{own.id}").json() == {"removed": 0, "ids": []}
    assert client.delete("/api/notifications/does-not-exist").json() == {"removed": 0, "ids": []}
    inbox = client.get("/api/notifications").json()
    assert inbox["items"] == []
    assert inbox["unread"] == 0
    assert _notify(alice, "dismiss-once") is False
    stored = _rows(alice)[0]
    assert stored.in_inbox is False
    assert stored.delivered_at is None
    assert stored.delivery is None
    assert _rows(bob)[0].in_inbox is True


def test_delete_selected_notifications_is_scoped_and_ignores_unknown_ids(monkeypatch):
    from api.auth import schemas as auth_schemas
    from api.auth.routes import get_current_user

    alice, bob = _new_user(), _new_user()
    for key in ("keep", "remove-a", "remove-b"):
        _notify(alice, key)
    _notify(bob, "other-account")
    own = {row.dedupe_key: row for row in _rows(alice)}
    other = _rows(bob)[0]
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: auth_schemas.UserOut(
            id=alice, email=f"{alice}@example.com", created_at=_at(2026, 1, 1)
        ),
    )
    client = TestClient(app)
    response = client.delete(
        "/api/notifications",
        params={"ids": [own["remove-a"].id, own["remove-b"].id, other.id]},
    )
    assert response.json()["removed"] == 2
    inbox = client.get("/api/notifications").json()
    assert [item["id"] for item in inbox["items"]] == [own["keep"].id]
    assert _rows(bob)[0].in_inbox is True
    assert client.delete("/api/notifications", params={"ids": "missing"}).json() == {
        "removed": 0,
        "ids": [],
    }
    assert len(client.get("/api/notifications").json()["items"]) == 1


def test_clear_notifications_includes_older_read_and_unread_entries(monkeypatch):
    from api.auth import schemas as auth_schemas
    from api.auth.routes import get_current_user

    alice, bob = _new_user(), _new_user()
    for index in range(32):
        _notify(alice, f"bulk:{index}", kind="scan_attention")
    _notify(bob, "keep")
    first = _rows(alice)[0]
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: auth_schemas.UserOut(
            id=alice, email=f"{alice}@example.com", created_at=_at(2026, 1, 1)
        ),
    )
    client = TestClient(app)
    assert client.post(f"/api/notifications/{first.id}/read").json() == {"marked": 1}
    before = client.get("/api/notifications").json()
    assert len(before["items"]) == 30
    assert before["unread"] == 31
    response = client.delete("/api/notifications")
    assert response.status_code == 200
    assert response.json()["removed"] == 32
    assert client.delete("/api/notifications").json() == {"removed": 0, "ids": []}
    after = client.get("/api/notifications").json()
    assert after["items"] == []
    assert after["unread"] == 0
    assert len(_rows(alice)) == 32
    assert all(not row.in_inbox for row in _rows(alice))
    assert _rows(bob)[0].in_inbox is True
    assert _notify(alice, "bulk:0", kind="scan_attention") is False
