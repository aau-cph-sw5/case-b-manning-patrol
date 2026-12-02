"""Map database events and adjustments to the domain records used by services."""

from uuid import UUID

from src.db.models.adjustment import Adjustment
from src.db.models.event import Event
from src.domain.adjustment import AdjustmentRecord
from src.domain.event import EventRecord


class EventRecordMapper:
    """Convert ``Event`` and ``Adjustment`` rows into domain records.

    Shared by the coverage and train manning services, which both compute
    their reports from the same event log.
    """

    @staticmethod
    def to_adjustment_record(
        adjustment: Adjustment, steward_ref: UUID | None
    ) -> AdjustmentRecord:
        """Return ``adjustment`` as an ``AdjustmentRecord``.

        ``steward_ref`` is the steward an untargeted adjustment adds an event
        for; pass None for targeted adjustments or when it is unknown.
        """
        return AdjustmentRecord(
            adjustment_id=adjustment.adjustment_id,
            target_event_id=adjustment.target_event_id,
            steward_ref=steward_ref,
            event_type=adjustment.corrected_fact_type,
            beacon_id=adjustment.corrected_beacon_id,
            occurred_at=adjustment.corrected_occured_at,
            server_timestamp=adjustment.server_timestamp,
        )

    @staticmethod
    def to_record(event: Event) -> EventRecord:
        """Return ``event`` as an ``EventRecord``, dropping storage-only fields."""
        return EventRecord(
            event_id=event.event_id,
            event_type=event.event_type,
            steward_ref=event.steward_ref,
            beacon_id=event.beacon_id,
            device_timestamp=event.device_timestamp,
            server_timestamp=event.server_timestamp,
        )
