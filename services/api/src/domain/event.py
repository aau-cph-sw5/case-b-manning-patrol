"""Steward event types and the event and adjustment records used by coverage."""

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum
from uuid import UUID


class EventType(StrEnum):
    """Kinds of event a steward's phone sends."""

    CONNECT_EVENT = "connect"
    DISCONNECT_EVENT = "disconnect"
    START_EVENT = "shift_start"
    STOP_EVENT = "shift_stop"


@dataclass(frozen=True)
class EventRecord:
    """A steward event as used by the coverage calculation.

    ``device_timestamp`` is when the phone saw the event and is the time
    coverage is based on; ``server_timestamp`` is when the backend received
    it. ``beacon_id`` is normally None for START and STOP events.
    """

    event_id: UUID
    event_type: EventType
    steward_ref: UUID
    beacon_id: UUID | None
    device_timestamp: datetime
    server_timestamp: datetime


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
