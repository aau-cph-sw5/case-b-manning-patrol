"""Schema for a completed-shift summary."""

from datetime import date, datetime

from pydantic import BaseModel


class ShiftSummaryResponse(BaseModel):
    """Summary figures for one completed shift."""

    shift_date: date
    shift_started_at: datetime
    shift_finished_at: datetime
    report_generated_at: datetime
    manned_time_seconds: int
    running_time_seconds: int
    compliant_stations: int
    overdue_stations: int
