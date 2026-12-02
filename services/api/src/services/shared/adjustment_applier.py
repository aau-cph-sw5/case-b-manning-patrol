"""Apply supervisor adjustments to the steward event log."""

import logging
from dataclasses import replace
from uuid import UUID

from src.domain.adjustment import AdjustmentRecord
from src.domain.event import EventRecord

logger = logging.getLogger(__name__)


class AdjustmentApplier:
    """Turn stored events and adjustments into the effective event records.

    Shared by the coverage and train manning services, so both compute from
    the same corrected picture. The stored events are never changed; the
    corrections only exist in the returned records.
    """

    def apply(
        self,
        events: list[EventRecord],
        adjustments: list[AdjustmentRecord],
    ) -> list[EventRecord]:
        """Return ``events`` with every applicable adjustment applied.

        Adjustments are applied in the order the backend recorded them, so
        when several correct the same event the latest one wins:

        - An adjustment targeting an event replaces its type, beacon and
          device timestamp. The event keeps its ID and steward.
        - An adjustment targeting an earlier adjustment corrects the same
          event that adjustment corrected, so corrections can be chained.
        - An untargeted adjustment adds a missing event, with the
          adjustment's ID as event ID. It is skipped when its steward is
          unknown.
        - An adjustment whose target is not among ``events`` or the
          applied adjustments is skipped, for example when the target was
          received after the moment being reconstructed.

        The result is in no particular order.
        """
        effective = {event.event_id: event for event in events}
        stored_event_ids = set(effective)
        corrected_event_ids: dict[UUID, UUID] = {}

        for adjustment in self._in_recorded_order(adjustments):
            if adjustment.target_event_id is None:
                added = self._added_event(adjustment)
                if added is not None:
                    effective[added.event_id] = added
                    corrected_event_ids[adjustment.adjustment_id] = added.event_id
                continue

            event_id = self._corrected_event_id(
                adjustment.target_event_id, stored_event_ids, corrected_event_ids
            )
            if event_id is None:
                logger.debug(
                    "Skipping adjustment %s: target %s is not known",
                    adjustment.adjustment_id,
                    adjustment.target_event_id,
                )
                continue
            corrected_event_ids[adjustment.adjustment_id] = event_id
            effective[event_id] = replace(
                effective[event_id],
                event_type=adjustment.event_type,
                beacon_id=adjustment.beacon_id,
                device_timestamp=adjustment.occurred_at,
                server_timestamp=adjustment.server_timestamp,
            )

        return list(effective.values())

    @staticmethod
    def _added_event(adjustment: AdjustmentRecord) -> EventRecord | None:
        if adjustment.steward_ref is None:
            logger.warning(
                "Skipping adjustment %s: no steward for the added event",
                adjustment.adjustment_id,
            )
            return None
        return EventRecord(
            event_id=adjustment.adjustment_id,
            event_type=adjustment.event_type,
            steward_ref=adjustment.steward_ref,
            beacon_id=adjustment.beacon_id,
            device_timestamp=adjustment.occurred_at,
            server_timestamp=adjustment.server_timestamp,
        )

    @staticmethod
    def _corrected_event_id(
        target_id: UUID,
        stored_event_ids: set[UUID],
        corrected_event_ids: dict[UUID, UUID],
    ) -> UUID | None:
        """Return the event a target refers to, following adjustment chains."""
        if target_id in corrected_event_ids:
            return corrected_event_ids[target_id]
        if target_id in stored_event_ids:
            return target_id
        return None

    @staticmethod
    def _in_recorded_order(
        adjustments: list[AdjustmentRecord],
    ) -> list[AdjustmentRecord]:
        return sorted(
            adjustments,
            key=lambda adjustment: (
                adjustment.server_timestamp,
                adjustment.adjustment_id,
            ),
        )
