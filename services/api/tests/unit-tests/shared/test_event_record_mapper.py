from datetime import UTC, datetime
from uuid import UUID

from src.db.models.adjustment import Adjustment
from src.db.models.event import Event
from src.domain.adjustment import AdjustmentRecord
from src.domain.event import EventRecord, EventType
from src.services.shared.event_record_mapper import EventRecordMapper

EVENT_ID = UUID("10000000-0000-0000-0000-000000000001")
ADJUSTMENT_ID = UUID("20000000-0000-0000-0000-000000000001")
STEWARD = UUID("660e8400-e29b-41d4-a716-446655440001")
BEACON = UUID("550e8400-e29b-41d4-a716-000000000002")
DEVICE_AT = datetime(2026, 5, 30, 3, 0, tzinfo=UTC)
SERVER_AT = datetime(2026, 5, 30, 3, 0, 5, tzinfo=UTC)


def make_event() -> Event:
    return Event(
        event_id=EVENT_ID,
        event_type=EventType.CONNECT_EVENT,
        steward_ref=STEWARD,
        beacon_id=BEACON,
        device_timestamp=DEVICE_AT,
        server_timestamp=SERVER_AT,
        source="test",
    )


def test_to_record_copies_the_event_fields():
    record = EventRecordMapper.to_record(make_event())

    assert record == EventRecord(
        event_id=EVENT_ID,
        event_type=EventType.CONNECT_EVENT,
        steward_ref=STEWARD,
        beacon_id=BEACON,
        device_timestamp=DEVICE_AT,
        server_timestamp=SERVER_AT,
    )


def test_to_record_keeps_a_none_beacon_id():
    event = make_event()
    event.beacon_id = None

    assert EventRecordMapper.to_record(event).beacon_id is None


def make_adjustment() -> Adjustment:
    return Adjustment(
        adjustment_id=ADJUSTMENT_ID,
        target_event_id=EVENT_ID,
        server_timestamp=SERVER_AT,
        source="test",
        corrected_fact_type=EventType.DISCONNECT_EVENT,
        corrected_beacon_id=BEACON,
        corrected_occured_at=DEVICE_AT,
    )


def test_to_adjustment_record_copies_the_corrected_fact():
    record = EventRecordMapper.to_adjustment_record(make_adjustment(), STEWARD)

    assert record == AdjustmentRecord(
        adjustment_id=ADJUSTMENT_ID,
        target_event_id=EVENT_ID,
        steward_ref=STEWARD,
        event_type=EventType.DISCONNECT_EVENT,
        beacon_id=BEACON,
        occurred_at=DEVICE_AT,
        server_timestamp=SERVER_AT,
    )


def test_to_adjustment_record_keeps_an_unknown_steward():
    record = EventRecordMapper.to_adjustment_record(make_adjustment(), None)

    assert record.steward_ref is None
