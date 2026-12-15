"""Compute per-station patrol coverage from the event log."""

from datetime import datetime
from uuid import UUID

from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models.patrol_area import PatrolArea
from src.db.repository.patrol_area import get_patrol_areas
from src.domain.coverage import (
    AreaCoverageReport,
    AreaReference,
    StationCoverageReport,
    StewardPatrolInterval,
)
from src.services.shared.event_log import EventLog
from src.services.shared.interval_builder import IntervalBuilder
from src.services.shared.interval_processor import IntervalProcessor
from src.services.station_coverage.coverage_window import CoverageWindow


class CoverageService:
    """Build coverage reports for every patrol area, grouped by station."""

    def __init__(
        self, builder: IntervalBuilder, rule: CoverageWindow, event_log: EventLog
    ) -> None:
        self._interval_builder = builder
        self._rule = rule
        self._event_log = event_log

    async def compute_coverage_reports(
        self,
        session: AsyncSession,
        now: datetime,
        shift_start_time: datetime | None = None,
        known_at: datetime | None = None,
    ) -> list[StationCoverageReport]:
        """Return the coverage of all stations as of ``now``.

        Loads every event with supervisor adjustments applied (see
        ``EventLog.load``) and every patrol area, builds visit intervals and
        evaluates each area with the coverage rule. ``now`` is passed in
        instead of read from the clock so results are deterministic and
        testable.

        ``shift_start_time`` is the scheduled shift start from
        ``ShiftSchedule``, never a START event. When given, intervals are
        clipped to ``[shift_start_time, now]``: intervals that start after
        ``now`` or end at or before the shift start are dropped, start times
        are moved up to the shift start, and intervals ending after ``now``
        are treated as still open. When ``None``, no clipping is done.

        ``known_at`` limits the calculation to events and adjustments the
        backend had recorded by then (by ``server_timestamp``), so coverage
        can be reproduced as it was known at that moment. When ``None``,
        everything stored is used, including late arrivals.

        Areas without a beacon get no intervals, areas without a station are
        left out, and stations and their areas are sorted by ID.
        """
        records = await self._event_log.load(session, known_at=known_at)
        areas = await get_patrol_areas(session)

        intervals = self._interval_builder.build(records)
        if shift_start_time is not None:
            intervals = IntervalProcessor.within_shift(intervals, shift_start_time, now)
        intervals_by_beacon = IntervalProcessor.group_by_beacon(intervals)
        area_reports = [
            self._evaluate_area(area, intervals_by_beacon, shift_start_time, now)
            for area in areas
        ]
        return self._group_by_station(area_reports)

    def _evaluate_area(
        self,
        area: PatrolArea,
        intervals_by_beacon: dict[UUID, list[StewardPatrolInterval]],
        shift_start_time: datetime | None,
        now: datetime,
    ) -> AreaCoverageReport:
        intervals = (
            intervals_by_beacon.get(area.beacon_id, [])
            if area.beacon_id is not None
            else []
        )
        return self._rule.evaluate(
            CoverageService._to_area_reference(area), intervals, shift_start_time, now
        )

    @staticmethod
    def _group_by_station(
        area_reports: list[AreaCoverageReport],
    ) -> list[StationCoverageReport]:
        reports_by_station: dict[str, list[AreaCoverageReport]] = {}
        for report in area_reports:
            station_id = report.area.station_id
            if station_id is None:
                continue
            reports_by_station.setdefault(station_id, []).append(report)

        return [
            StationCoverageReport(
                station_id=station_id,
                areas=tuple(sorted(reports, key=lambda report: report.area.area_id)),
            )
            for station_id, reports in sorted(reports_by_station.items())
        ]

    @staticmethod
    def _to_area_reference(area: PatrolArea) -> AreaReference:
        return AreaReference(area.station_id, area.area_id, area.area_kind)
