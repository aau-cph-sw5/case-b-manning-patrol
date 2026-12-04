"""The adjustment record used by the coverage and manning calculations."""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from src.domain.event import EventType


@dataclass(frozen=True)
class AdjustmentRecord:
    """A supervisor's correction as used by the coverage calculation.

    ``target_event_id`` is the event or earlier adjustment this one replaces;
    None means the adjustment records an event that was never received.
    ``steward_ref`` is only needed for such untargeted adjustments, since a
    targeted one keeps the steward of what it replaces. It is None when the
    steward could not be resolved, for example after anonymization.
    ``occurred_at`` is when the corrected fact happened and
    ``server_timestamp`` is when the backend recorded the correction.
    """

    adjustment_id: UUID
    target_event_id: UUID | None
    steward_ref: UUID | None
    event_type: EventType
    beacon_id: UUID | None
    occurred_at: datetime
    server_timestamp: datetime
