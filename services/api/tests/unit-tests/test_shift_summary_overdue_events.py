"""Unit tests for the overdue station events in the shift summary."""

from datetime import UTC, datetime

import pytest
from fastapi import HTTPException

from src.api.v2.routers.shift_summary import _build_overdue_station_events
from src.db.models.overdue_log import OverdueLogEntry

STATIONS = {"STN-001": "Vestamager", "STN-015": "Flintholm"}


def _event(
    entry_id: str, station_id: str | None, overdue_at: datetime
) -> OverdueLogEntry:
    return OverdueLogEntry(
        entry_id=entry_id,
        entry_type="DETECTED",
        station_id=station_id,
        area_id=f"{entry_id}-area",
        area_kind="platform",
        overdue_at=overdue_at,
        detected_at=overdue_at,
        last_covered_at=None,
        cleared_at=None,
        source="test",
    )


def test_one_entry_per_episode_oldest_first() -> None:
    events = [
        _event("b", "STN-015", datetime(2026, 11, 3, 2, 30, tzinfo=UTC)),
        _event("a", "STN-015", datetime(2026, 11, 3, 0, 0, tzinfo=UTC)),
        _event("c", "STN-001", datetime(2026, 11, 3, 1, 0, tzinfo=UTC)),
    ]

    result = _build_overdue_station_events(events, STATIONS)

    assert [(e.station_id, e.area_id, e.overdue_at) for e in result] == [
        ("STN-015", "a-area", datetime(2026, 11, 3, 0, 0, tzinfo=UTC)),
        ("STN-001", "c-area", datetime(2026, 11, 3, 1, 0, tzinfo=UTC)),
        ("STN-015", "b-area", datetime(2026, 11, 3, 2, 30, tzinfo=UTC)),
    ]
    assert [e.station_name for e in result] == ["Flintholm", "Vestamager", "Flintholm"]
    assert all(e.area_kind == "platform" for e in result)


def test_station_overdue_twice_appears_twice() -> None:
    events = [
        _event("a", "STN-015", datetime(2026, 11, 3, 0, 0, tzinfo=UTC)),
        _event("b", "STN-015", datetime(2026, 11, 3, 3, 30, tzinfo=UTC)),
    ]

    result = _build_overdue_station_events(events, STATIONS)

    assert len(result) == 2
    assert all(e.station_name == "Flintholm" for e in result)
    assert result[0].overdue_at < result[1].overdue_at


def test_missing_station_id_raises() -> None:
    with pytest.raises(HTTPException):
        _build_overdue_station_events(
            [_event("x", None, datetime(2026, 11, 3, tzinfo=UTC))], STATIONS
        )
