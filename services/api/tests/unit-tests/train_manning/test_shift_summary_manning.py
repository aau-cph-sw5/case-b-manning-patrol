"""Unit tests for historical manning percentages in shift summaries."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

from src.api.v2.routers.shift_summary import _manning_percent
from src.domain.train_manning import TrainManningReport, TrainReference

AS_OF = datetime(2026, 11, 27, 6, 0, tzinfo=UTC)
TRAIN_ID = UUID("10000000-0000-0000-0000-000000000001")
BEACON = UUID("00000000-0000-0000-0000-00000000a001")


def report(
    line_ids: frozenset[str],
    running_hours: float,
    manned_hours: float,
) -> TrainManningReport:
    return TrainManningReport(
        train=TrainReference(
            train_id=TRAIN_ID,
            slug="a29",
            beacon_id=BEACON,
            line_ids=line_ids,
        ),
        running_time=timedelta(hours=running_hours),
        manned_time=timedelta(hours=manned_hours),
        manned_now=manned_hours > 0,
        current_steward_ids=frozenset(),
        as_of=AS_OF,
    )


def test_manning_percent_uses_aggregate_time_weighted_ratio() -> None:
    trains = (
        report(frozenset({"M1"}), running_hours=2, manned_hours=2),
        report(frozenset({"M3"}), running_hours=2, manned_hours=0),
    )

    assert _manning_percent(trains) == 50
    assert _manning_percent(trains, frozenset({"M1", "M2"})) == 100
    assert _manning_percent(trains, frozenset({"M3", "M4"})) == 0


def test_train_in_overlapping_line_groups_counts_in_each_group() -> None:
    trains = (report(frozenset({"M1", "M3"}), 4, 1),)

    assert _manning_percent(trains, frozenset({"M1", "M2"})) == 25
    assert _manning_percent(trains, frozenset({"M3", "M4"})) == 25


def test_manning_percent_is_none_when_group_has_no_running_time() -> None:
    trains = (report(frozenset({"M1"}), running_hours=0, manned_hours=0),)

    assert _manning_percent(trains) is None
    assert _manning_percent(trains, frozenset({"M3", "M4"})) is None
