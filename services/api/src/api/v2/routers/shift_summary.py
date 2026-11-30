"""Endpoint for summaries of completed shifts."""

from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from src.api.v2.dependencies import AsyncDbSessionDep
from src.api.v2.schemas.shift_summary import ShiftSummaryResponse
from src.authorization.dependencies import require_permission
from src.domain.compliance import CompliancePicture
from src.domain.coverage import CoverageStatus
from src.security.current_user import User
from src.services.compliance.reconstruction import ComplianceReconstructor

router = APIRouter(tags=["shift-summary"])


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
    reconstructor: ComplianceReconstructor = (
        request.app.state.compliance_reconstructor
    )
    now = datetime.now(UTC)
    shift = reconstructor.shift_schedule.shift_on(day)

    if shift.end > now:
        raise HTTPException(
            status_code=400,
            detail="The selected shift has not finished",
        )

    picture = await reconstructor.reconstruct(
        session,
        day,
        current_time=now,
    )

    return build_summary(
        picture=picture,
        shift_date=day,
        report_generated_at=datetime.now(UTC),
    )


def build_summary(
    picture: CompliancePicture,
    shift_date: date,
    report_generated_at: datetime,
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
        compliant_stations=sum(
            station.coverage_status == CoverageStatus.COMPLIANT
            for station in picture.stations
        ),
        overdue_stations=sum(
            station.coverage_status == CoverageStatus.OVERDUE
            for station in picture.stations
        ),
    )
