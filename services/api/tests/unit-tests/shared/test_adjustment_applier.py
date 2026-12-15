"""Unit tests for AdjustmentApplier.apply."""

import logging
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest

from src.domain.adjustment import AdjustmentRecord
from src.domain.event import EventRecord, EventType
from src.services.shared.adjustment_applier import AdjustmentApplier
from src.services.shared.interval_builder import IntervalBuilder

STEWARD_1 = UUID("660e8400-e29b-41d4-a716-446655440001")
STEWARD_2 = UUID("660e8400-e29b-41d4-a716-446655440002")
STATION_2 = UUID("550e8400-e29b-41d4-a716-000000000002")
TRAIN_50 = UUID("550e8400-e29b-41d4-a716-000000000050")

T0 = datetime(2026, 5, 30, 3, 0, tzinfo=UTC)
RECORDED = T0 + timedelta(days=1)
RECORDED_LATER = RECORDED + timedelta(minutes=1)


def at(seconds: int) -> datetime:
    return T0 + timedelta(seconds=seconds)


def event(
    event_type: EventType,
    seconds: int,
    beacon_id: UUID | None = STATION_2,
) -> EventRecord:
    return EventRecord(
        event_id=uuid4(),
        event_type=event_type,
        steward_ref=STEWARD_1,
        beacon_id=beacon_id,
        device_timestamp=at(seconds),
        server_timestamp=at(seconds),
    )


def adjustment(
    event_type: EventType,
    seconds: int,
    target_event_id: UUID | None = None,
    **overrides: Any,
) -> AdjustmentRecord:
    fields: dict[str, Any] = {
        "adjustment_id": uuid4(),
        "target_event_id": target_event_id,
        "steward_ref": None,
        "event_type": event_type,
        "beacon_id": STATION_2,
        "occurred_at": at(seconds),
        "server_timestamp": RECORDED,
    }
    return AdjustmentRecord(**(fields | overrides))


def by_id(records: list[EventRecord]) -> dict[UUID, EventRecord]:
    return {record.event_id: record for record in records}


@pytest.fixture
def applier() -> AdjustmentApplier:
    return AdjustmentApplier()


def test_no_adjustments_returns_the_events_unchanged(applier):
    events = [
        event(EventType.CONNECT_EVENT, 0),
        event(EventType.DISCONNECT_EVENT, 30),
    ]

    assert by_id(applier.apply(events, [])) == by_id(events)


def test_correction_replaces_the_time_of_the_target_event(applier):
    disconnect = event(EventType.DISCONNECT_EVENT, 30)
    fix = adjustment(EventType.DISCONNECT_EVENT, 600, disconnect.event_id)

    corrected = by_id(applier.apply([disconnect], [fix]))[disconnect.event_id]

    assert corrected.device_timestamp == at(600)
    assert corrected.server_timestamp == fix.server_timestamp


def test_correction_replaces_the_beacon_of_the_target_event(applier):
    connect = event(EventType.CONNECT_EVENT, 0)
    fix = adjustment(EventType.CONNECT_EVENT, 0, connect.event_id, beacon_id=TRAIN_50)

    corrected = by_id(applier.apply([connect], [fix]))[connect.event_id]

    assert corrected.beacon_id == TRAIN_50


def test_correction_replaces_the_type_of_the_target_event(applier):
    connect = event(EventType.CONNECT_EVENT, 30)
    fix = adjustment(EventType.DISCONNECT_EVENT, 30, connect.event_id)

    corrected = by_id(applier.apply([connect], [fix]))[connect.event_id]

    assert corrected.event_type == EventType.DISCONNECT_EVENT


def test_correction_keeps_the_steward_of_the_target_event(applier):
    connect = event(EventType.CONNECT_EVENT, 0)
    fix = adjustment(
        EventType.CONNECT_EVENT, 10, connect.event_id, steward_ref=STEWARD_2
    )

    corrected = by_id(applier.apply([connect], [fix]))[connect.event_id]

    assert corrected.steward_ref == STEWARD_1


def test_correction_leaves_other_events_unchanged(applier):
    connect = event(EventType.CONNECT_EVENT, 0)
    disconnect = event(EventType.DISCONNECT_EVENT, 30)
    fix = adjustment(EventType.DISCONNECT_EVENT, 600, disconnect.event_id)

    result = by_id(applier.apply([connect, disconnect], [fix]))

    assert len(result) == 2
    assert result[connect.event_id] == connect


def test_untargeted_adjustment_adds_a_missing_event(applier):
    connect = event(EventType.CONNECT_EVENT, 0)
    missing = adjustment(EventType.DISCONNECT_EVENT, 600, steward_ref=STEWARD_1)

    result = by_id(applier.apply([connect], [missing]))

    added = result[missing.adjustment_id]
    assert added.event_type == EventType.DISCONNECT_EVENT
    assert added.steward_ref == STEWARD_1
    assert added.beacon_id == STATION_2
    assert added.device_timestamp == at(600)
    assert result[connect.event_id] == connect


def test_untargeted_adjustment_without_steward_is_skipped(applier, caplog):
    connect = event(EventType.CONNECT_EVENT, 0)
    missing = adjustment(EventType.DISCONNECT_EVENT, 600, steward_ref=None)

    with caplog.at_level(logging.WARNING):
        result = applier.apply([connect], [missing])

    assert result == [connect]
    assert str(missing.adjustment_id) in caplog.text


def test_latest_recorded_correction_wins(applier):
    disconnect = event(EventType.DISCONNECT_EVENT, 30)
    later = adjustment(
        EventType.DISCONNECT_EVENT,
        900,
        disconnect.event_id,
        server_timestamp=RECORDED_LATER,
    )
    earlier = adjustment(EventType.DISCONNECT_EVENT, 600, disconnect.event_id)

    corrected = by_id(applier.apply([disconnect], [later, earlier]))

    assert corrected[disconnect.event_id].device_timestamp == at(900)


def test_correction_of_a_correction_changes_the_original_event(applier):
    disconnect = event(EventType.DISCONNECT_EVENT, 30)
    first = adjustment(EventType.DISCONNECT_EVENT, 600, disconnect.event_id)
    second = adjustment(
        EventType.DISCONNECT_EVENT,
        900,
        first.adjustment_id,
        server_timestamp=RECORDED_LATER,
    )

    result = by_id(applier.apply([disconnect], [second, first]))

    assert len(result) == 1
    assert result[disconnect.event_id].device_timestamp == at(900)


def test_correction_of_an_added_event_changes_the_added_event(applier):
    added = adjustment(EventType.CONNECT_EVENT, 0, steward_ref=STEWARD_1)
    fix = adjustment(
        EventType.CONNECT_EVENT,
        120,
        added.adjustment_id,
        server_timestamp=RECORDED_LATER,
    )

    result = by_id(applier.apply([], [added, fix]))

    assert len(result) == 1
    assert result[added.adjustment_id].device_timestamp == at(120)


def test_correction_of_an_unknown_target_is_skipped(applier):
    connect = event(EventType.CONNECT_EVENT, 0)
    fix = adjustment(EventType.CONNECT_EVENT, 600, target_event_id=uuid4())

    assert applier.apply([connect], [fix]) == [connect]


def test_correction_of_a_skipped_adjustment_is_skipped(applier):
    connect = event(EventType.CONNECT_EVENT, 0)
    orphan = adjustment(EventType.CONNECT_EVENT, 60, target_event_id=uuid4())
    fix = adjustment(
        EventType.CONNECT_EVENT,
        120,
        orphan.adjustment_id,
        server_timestamp=RECORDED_LATER,
    )

    assert applier.apply([connect], [orphan, fix]) == [connect]


def test_added_disconnect_closes_the_open_visit():
    connect = event(EventType.CONNECT_EVENT, 0)
    missing = adjustment(EventType.DISCONNECT_EVENT, 600, steward_ref=STEWARD_1)

    records = AdjustmentApplier().apply([connect], [missing])
    (interval,) = IntervalBuilder().build(records)

    assert interval.started_at == at(0)
    assert interval.ended_at == at(600)
