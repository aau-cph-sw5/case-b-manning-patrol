"""Unit tests for EventLog.load."""

from collections.abc import AsyncGenerator
from datetime import date, datetime, time, timedelta
from typing import Any
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel, func, select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import Adjustment, Event, StewardShiftIdentity
from src.db.models.adjustment_author import AdjustmentAuthor
from src.domain.event import EventRecord, EventType
from src.services.shared.event_log import EventLog
from src.services.shared.shift_schedule import ShiftSchedule

SCHEDULE = ShiftSchedule(
    start=time(0, 0),
    end=time(6, 0),
    timezone=ZoneInfo("Europe/Copenhagen"),
)
SHIFT_START = SCHEDULE.shift_on(date(2026, 11, 3)).start
PREVIOUS_SHIFT_START = SCHEDULE.shift_on(date(2026, 11, 2)).start
DURING_SHIFT = SHIFT_START + timedelta(hours=2)
RECORDED_LATER = SHIFT_START + timedelta(days=2)

ANDROID_ID = UUID("660e8400-e29b-41d4-a716-446655440001")
STEWARD_REF = UUID("0f6f2c3a-8d1e-4b7a-9c2d-3e4f5a6b7c8d")
BEACON = UUID("550e8400-e29b-41d4-a716-000000000002")
OTHER_BEACON = UUID("550e8400-e29b-41d4-a716-000000000050")


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

    async with AsyncSession(engine, expire_on_commit=False) as session:
        yield session

    await engine.dispose()


async def add_identity(
    session: AsyncSession,
    shift_start: datetime = SHIFT_START,
    android_id: UUID | None = ANDROID_ID,
) -> None:
    session.add(
        StewardShiftIdentity(
            steward_ref=STEWARD_REF, android_id=android_id, shift_start=shift_start
        )
    )
    await session.commit()


async def add_event(session: AsyncSession, at: datetime = DURING_SHIFT) -> Event:
    event = Event(
        event_id=uuid4(),
        event_type=EventType.CONNECT_EVENT,
        steward_ref=STEWARD_REF,
        beacon_id=BEACON,
        device_timestamp=at,
        server_timestamp=at,
        source="test",
    )
    session.add(event)
    await session.commit()
    return event


async def add_adjustment(
    session: AsyncSession,
    author_android_id: UUID | None = ANDROID_ID,
    **overrides: Any,
) -> Adjustment:
    """Store an adjustment and its author row; ``overrides`` sets adjustment fields.

    By default the adjustment adds a connect at ``BEACON`` during the shift,
    with no target, recorded at ``RECORDED_LATER``.
    """
    fields: dict[str, Any] = {
        "adjustment_id": uuid4(),
        "target_event_id": None,
        "server_timestamp": RECORDED_LATER,
        "source": "test",
        "corrected_fact_type": EventType.CONNECT_EVENT,
        "corrected_beacon_id": BEACON,
        "corrected_occured_at": DURING_SHIFT,
    }
    adjustment = Adjustment(**(fields | overrides))
    session.add(adjustment)
    session.add(
        AdjustmentAuthor(
            adjustment_id=adjustment.adjustment_id,
            android_id=author_android_id,
            reason=None if author_android_id is None else "reason",
            author=None if author_android_id is None else "supervisor",
            server_timestamp=adjustment.server_timestamp,
        )
    )
    await session.commit()
    return adjustment


async def load(
    session: AsyncSession, known_at: datetime | None = None
) -> dict[UUID, EventRecord]:
    records = await EventLog(SCHEDULE).load(session, known_at=known_at)
    return {record.event_id: record for record in records}


async def test_without_adjustments_returns_the_stored_events(session):
    event = await add_event(session)

    records = await load(session)

    assert list(records) == [event.event_id]
    assert records[event.event_id].device_timestamp == DURING_SHIFT


async def test_correction_is_applied_to_its_target_event(session):
    event = await add_event(session)
    await add_adjustment(
        session, target_event_id=event.event_id, corrected_beacon_id=OTHER_BEACON
    )

    records = await load(session)

    assert records[event.event_id].beacon_id == OTHER_BEACON


async def test_added_event_gets_the_steward_of_its_shift(session):
    await add_identity(session)
    added = await add_adjustment(session)

    records = await load(session)

    assert records[added.adjustment_id].steward_ref == STEWARD_REF


async def test_added_event_without_identity_in_that_shift_is_left_out(session):
    await add_identity(session, shift_start=PREVIOUS_SHIFT_START)
    added = await add_adjustment(session)

    records = await load(session)

    assert added.adjustment_id not in records


async def test_added_event_with_anonymized_author_is_left_out(session):
    await add_identity(session)
    added = await add_adjustment(session, author_android_id=None)

    records = await load(session)

    assert added.adjustment_id not in records


async def test_added_event_with_anonymized_identity_is_left_out(session):
    await add_identity(session, android_id=None)
    added = await add_adjustment(session)

    records = await load(session)

    assert added.adjustment_id not in records


async def test_known_at_leaves_out_adjustments_recorded_later(session):
    await add_identity(session)
    event = await add_event(session)
    await add_adjustment(
        session, target_event_id=event.event_id, corrected_beacon_id=OTHER_BEACON
    )
    added = await add_adjustment(session)

    records = await load(session, known_at=RECORDED_LATER - timedelta(seconds=1))

    assert records[event.event_id].beacon_id == BEACON
    assert added.adjustment_id not in records


async def test_known_at_leaves_out_corrections_of_events_received_later(session):
    event = await add_event(session, at=RECORDED_LATER)
    await add_adjustment(session, target_event_id=event.event_id)

    records = await load(session, known_at=RECORDED_LATER - timedelta(seconds=1))

    assert records == {}


async def test_load_does_not_create_steward_identities(session):
    await add_adjustment(session)

    await load(session)

    count = await session.exec(select(func.count()).select_from(StewardShiftIdentity))
    assert count.one() == 0
