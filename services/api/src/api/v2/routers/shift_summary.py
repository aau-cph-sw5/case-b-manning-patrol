"""Endpoint for summaries of completed shifts."""

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from src.api.v2.dependencies import AsyncDbSessionDep
from src.api.v2.schemas.shift_summary import (
    DurationBucket,
    OverdueStationEvent,
    ShiftSummaryResponse,
)
from src.authorization.dependencies import require_permission
from src.db.models.overdue_log import OverdueLogEntry
from src.db.repository.at_risk_log import at_risk_onsets
from src.db.repository.overdue_log import overdue_events, overdue_onsets
from src.db.repository.station import get_stations
from src.domain.compliance import CompliancePicture
from src.domain.coverage import CoverageStatus
from src.domain.train_manning import TrainManningReport
from src.security.current_user import User
from src.services.compliance.reconstruction import ComplianceReconstructor

router = APIRouter(tags=["shift-summary"])


@dataclass(frozen=True)
class ShiftSummaryDetails:
    buckets: list[DurationBucket]
    overdue_station_events: list[OverdueStationEvent]


def _bucket_label(hours: int) -> str:
    return f"{hours}:00-{hours}:59"


def _bucket_durations(durations: list[timedelta]) -> dict[int, int]:
    counts: dict[int, int] = {}
    for duration in durations:
        hours = int(duration.total_seconds() // 3600)
        counts[hours] = counts.get(hours, 0) + 1
    return counts


def _build_duration_buckets(
    overdue_durations: list[timedelta],
    at_risk_durations: list[timedelta],
) -> list[DurationBucket]:
    overdue_counts = _bucket_durations(overdue_durations)
    at_risk_counts = _bucket_durations(at_risk_durations)
    last_bucket = max([*overdue_counts, *at_risk_counts, -1])

    return [
        DurationBucket(
            label=_bucket_label(hour),
            overdue_count=overdue_counts.get(hour, 0),
            at_risk_count=at_risk_counts.get(hour, 0),
        )
        for hour in range(last_bucket + 1)
    ]


def _manning_percent(
    trains: tuple[TrainManningReport, ...],
    line_ids: frozenset[str] | None = None,
) -> float | None:
    selected_trains = [
        train
        for train in trains
        if line_ids is None or train.train.line_ids.intersection(line_ids)
    ]
    running_time = sum(
        (train.running_time for train in selected_trains),
        start=timedelta(),
    )
    if running_time <= timedelta():
        return None

    manned_time = sum(
        (train.manned_time for train in selected_trains),
        start=timedelta(),
    )
    return manned_time.total_seconds() / running_time.total_seconds() * 100


def _require_station_id(event: OverdueLogEntry, station_names: dict[str, str]) -> str:
    station_id = event.station_id
    if station_id is None or station_id not in station_names:
        raise HTTPException(
            status_code=500,
            detail=f"Missing station name for overdue event {event.entry_id}",
        )
    return station_id


def _build_overdue_station_events(
    events: list[OverdueLogEntry],
    station_names: dict[str, str],
) -> list[OverdueStationEvent]:
    first_overdue_at: dict[str, datetime] = {}
    for event in events:
        station_id = event.station_id
        if station_id is None:
            raise HTTPException(
                status_code=500,
                detail=f"Missing station ID for overdue event {event.entry_id}",
            )
        first_overdue_at[station_id] = min(
            first_overdue_at.get(station_id, event.overdue_at),
            event.overdue_at,
        )

    return [
        OverdueStationEvent(
            station_id=station_id,
            station_name=station_names.get(station_id, station_id),
            overdue_at=overdue_at,
        )
        for station_id, overdue_at in sorted(first_overdue_at.items())
    ]


async def _get_overdue_station_events(
    session: AsyncDbSessionDep,
    start: datetime,
    end: datetime,
) -> list[OverdueStationEvent]:
    stations = await get_stations(session)
    station_names = {
        station.id: station.name for station in stations if station.id is not None
    }
    events = await overdue_events(session, start, end)
    return _build_overdue_station_events(events, station_names)


@router.get("/shift-summary")
async def get_shift_summary(
    day: Annotated[
        date,
        Query(description="The local date when the shift started, YYYY-MM-DD."),
    ],
    request: Request,
    session: AsyncDbSessionDep,
    user: Annotated[
        User,
        Depends(require_permission("shift_summary_view")),
    ],
) -> ShiftSummaryResponse:
    """Return summary figures for a completed shift."""
    reconstructor: ComplianceReconstructor = request.app.state.compliance_reconstructor
    now = datetime.now(UTC)
    shift = reconstructor.shift_schedule.shift_on(day)

    if shift.end > now:
        raise HTTPException(
            status_code=409,
            detail="The selected shift has not finished",
        )

    overdue_station_events = await _get_overdue_station_events(
        session,
        shift.start,
        shift.end,
    )
    buckets = _build_duration_buckets(
        overdue_durations=await overdue_onsets(session, shift.start, shift.end),
        at_risk_durations=await at_risk_onsets(session, shift.start),
    )

    picture = await reconstructor.reconstruct(
        session,
        day,
        current_time=now,
    )

    details = ShiftSummaryDetails(
        buckets=buckets,
        overdue_station_events=overdue_station_events,
    )
    return build_summary(
        picture=picture,
        shift_date=day,
        report_generated_at=datetime.now(UTC),
        details=details,
    )


def build_summary(
    picture: CompliancePicture,
    shift_date: date,
    report_generated_at: datetime,
    details: ShiftSummaryDetails,
) -> ShiftSummaryResponse:
    """Build the response from reconstructed shift data."""
    trains = picture.trains
    manned_time = sum(
        (train.manned_time for train in trains),
        start=timedelta(),
    )
    running_time = sum(
        (train.running_time for train in trains),
        start=timedelta(),
    )

    return ShiftSummaryResponse(
        shift_date=shift_date,
        shift_started_at=picture.shift.start,
        shift_finished_at=picture.shift.end,
        report_generated_at=report_generated_at,
        manned_time_seconds=int(manned_time.total_seconds()),
        running_time_seconds=int(running_time.total_seconds()),
        manning_percent=_manning_percent(trains),
        m1m2_manning_percent=_manning_percent(trains, frozenset({"M1", "M2"})),
        m3m4_manning_percent=_manning_percent(trains, frozenset({"M3", "M4"})),
        compliant_stations=sum(
            station.coverage_status == CoverageStatus.COMPLIANT
            for station in picture.stations
        ),
        overdue_stations=sum(
            station.coverage_status == CoverageStatus.OVERDUE
            for station in picture.stations
        ),
        overdue_station_events=details.overdue_station_events,
        buckets=details.buckets,
    )
