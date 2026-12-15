"""Load the steward event log with supervisor adjustments applied."""

from datetime import datetime
from uuid import UUID

from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models.adjustment import Adjustment
from src.db.repository.adjustment import get_adjustment_android_ids, get_adjustments
from src.db.repository.event import get_events
from src.db.repository.steward_shift_identity import find_steward_ref
from src.domain.adjustment import AdjustmentRecord
from src.domain.event import EventRecord
from src.services.shared.adjustment_applier import AdjustmentApplier
from src.services.shared.event_record_mapper import EventRecordMapper
from src.services.shared.shift_schedule import ShiftSchedule


class EventLog:
    """Read the effective event records that coverage and manning are built from.

    Shared by the coverage and train manning services, so live dashboards and
    reconstructed pictures both count the same corrected events.
    """

    def __init__(self, shift_schedule: ShiftSchedule) -> None:
        self._shift_schedule = shift_schedule
        self._applier = AdjustmentApplier()

    async def load(
        self,
        session: AsyncSession,
        known_at: datetime | None = None,
    ) -> list[EventRecord]:
        """Return every stored event with the stored adjustments applied.

        With ``known_at``, only events and adjustments the backend had
        recorded by then (by ``server_timestamp``) are used, so a past
        picture can be rebuilt as it was known at that moment. ``None`` uses
        everything, including late arrivals.

        An adjustment that adds a missing event is matched to the steward's
        identity for the shift its corrected fact falls in. It is left out
        when no such identity exists, for example when the steward sent no
        events that shift or has been anonymized. Only reads the database.
        """
        events = await get_events(session, known_at=known_at)
        adjustments = await get_adjustments(session, known_at=known_at)

        return self._applier.apply(
            [EventRecordMapper.to_record(event) for event in events],
            await self._to_records(session, adjustments),
        )

    async def _to_records(
        self, session: AsyncSession, adjustments: list[Adjustment]
    ) -> list[AdjustmentRecord]:
        untargeted_ids = [
            adjustment.adjustment_id
            for adjustment in adjustments
            if adjustment.target_event_id is None
        ]
        android_ids = await get_adjustment_android_ids(session, untargeted_ids)

        records = []
        for adjustment in adjustments:
            steward_ref = None
            android_id = android_ids.get(adjustment.adjustment_id)
            if android_id is not None:
                steward_ref = await self._steward_ref(session, android_id, adjustment)
            records.append(
                EventRecordMapper.to_adjustment_record(adjustment, steward_ref)
            )
        return records

    async def _steward_ref(
        self, session: AsyncSession, android_id: UUID, adjustment: Adjustment
    ) -> UUID | None:
        shift = self._shift_schedule.latest_shift(adjustment.corrected_occured_at)
        return await find_steward_ref(session, android_id, shift.start)
