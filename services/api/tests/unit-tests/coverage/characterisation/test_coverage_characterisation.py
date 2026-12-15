"""Characterisation tests pinning the B-007 coverage computation as it is.

These tests do not say what coverage *should* be; the rule tests next to them
do that. They record what ``CoverageService.compute_coverage_reports``
*does* today over a fixed shift, so a future change that alters any visible
result, on purpose or not, fails here first.

The input is ``shift_fixture.v1.json``. The computation is run as of many
moments through the shift: every minute, plus the seconds around each event
and correction and around every point where a visit could qualify or an area
could become overdue. For every area the visible state is kept only where it
changes, which gives the timeline stored in ``expected_coverage.v1.json``.
The same run is repeated with events limited to what the server knew at the
fixture's ``known_at`` moments.

If a change to the coverage computation is intended, regenerate the snapshot
and review its diff like code::

    UPDATE_COVERAGE_SNAPSHOT=1 uv run pytest tests/unit-tests/coverage/characterisation

Never regenerate it to make an unintended change pass.
"""

import json
import os
from collections.abc import AsyncGenerator
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid5

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import Adjustment, Event, PatrolArea, Station
from src.domain.coverage import AreaCoverageReport, StationCoverageReport
from src.domain.event import EventType
from src.domain.patrol_area import AreaKind
from src.services.shared.event_log import EventLog
from src.services.shared.interval_builder import IntervalBuilder
from src.services.shared.shift_schedule import ShiftSchedule
from src.services.station_coverage.coverage_service import CoverageService
from src.services.station_coverage.coverage_window import (
    MIN_QUALIFYING_DURATIONS,
    TIME_UNTIL_NEXT_NEEDED_PATROL,
    CoverageWindow,
)

HERE = Path(__file__).parent
FIXTURE_FILE = HERE / "shift_fixture.v1.json"
SNAPSHOT_FILE = HERE / "expected_coverage.v1.json"
UPDATE_ENV = "UPDATE_COVERAGE_SNAPSHOT"

FIXTURE: dict[str, Any] = json.loads(FIXTURE_FILE.read_text(encoding="utf-8"))
FIXTURE_DATE = date.fromisoformat(FIXTURE["date"])
ID_NAMESPACE = UUID("0c0e0000-0000-4000-8000-000000000000")

STEP = timedelta(minutes=5)
AROUND = [timedelta(seconds=s) for s in (-1, 0, 1)]
QUALIFYING = [timedelta(seconds=s) for s in (9, 10, 11, 19, 20, 21)]

State = dict[str, Any]


def at(clock: str) -> datetime:
    """Return the fixture-day UTC instant for an ``HH:MM:SS`` clock time."""
    return datetime.combine(FIXTURE_DATE, time.fromisoformat(clock), tzinfo=UTC)


def label(moment: datetime | None) -> str | None:
    """Return ``HH:MM:SS`` for a fixture-day instant, else full ISO 8601."""
    if moment is None:
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    moment = moment.astimezone(UTC)
    if moment.date() == FIXTURE_DATE:
        return moment.strftime("%H:%M:%S")
    return moment.isoformat()


def stable_id(name: str) -> UUID:
    """Return the same UUID for a fixture label on every run."""
    return uuid5(ID_NAMESPACE, name)


SHIFT_START = at(FIXTURE["shift_start"])
EVALUATE_UNTIL = at(FIXTURE["evaluate_until"])
BEACONS = {name: UUID(value) for name, value in FIXTURE["beacons"].items()}
STEWARDS = {name: UUID(value) for name, value in FIXTURE["stewards"].items()}
STEWARD_NAMES = {value: name for name, value in STEWARDS.items()}


def fixture_rows(reverse: bool) -> list[SQLModel]:
    """Return the fixture's events and adjustments as table rows.

    With ``reverse`` the rows come back in reverse order, to show the result
    does not depend on the order the database returns them in.
    """
    rows: list[SQLModel] = []
    for entry in FIXTURE["events"]:
        beacon = entry["beacon"]
        rows.append(
            Event(
                event_id=stable_id(entry["id"]),
                event_type=EventType(entry["type"]),
                steward_ref=STEWARDS[entry["steward"]],
                beacon_id=BEACONS[beacon] if beacon is not None else None,
                device_timestamp=at(entry["at"]),
                server_timestamp=at(entry.get("received", entry["at"])),
                source="characterisation",
            )
        )
    for entry in FIXTURE["adjustments"]:
        rows.append(
            Adjustment(
                adjustment_id=stable_id(entry["id"]),
                target_event_id=stable_id(entry["target"]),
                server_timestamp=at(entry["received"]),
                source="characterisation",
                corrected_fact_type=EventType(entry["type"]),
                corrected_beacon_id=BEACONS[entry["beacon"]],
                corrected_occured_at=at(entry["at"]),
            )
        )
    return list(reversed(rows)) if reverse else rows


async def open_session(reverse: bool) -> AsyncGenerator[AsyncSession]:
    """Yield an in-memory database holding the fixture's areas and events."""
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

    async with AsyncSession(engine) as session:
        for station_id in FIXTURE["stations"]:
            session.add(Station(id=station_id, name=station_id))
        await session.flush()
        for area in FIXTURE["areas"]:
            session.add(
                PatrolArea(
                    beacon_id=BEACONS[area["beacon"]],
                    station_id=area["station_id"],
                    area_id=area["area_id"],
                    area_kind=AreaKind(area["kind"]),
                )
            )
        session.add_all(fixture_rows(reverse))
        await session.commit()
        yield session

    await engine.dispose()


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    async for session in open_session(reverse=False):
        yield session


@pytest_asyncio.fixture
async def reversed_session() -> AsyncGenerator[AsyncSession]:
    async for session in open_session(reverse=True):
        yield session


@pytest.fixture
def service() -> CoverageService:
    rule = CoverageWindow(
        time_until_next_needed_patrol=TIME_UNTIL_NEXT_NEEDED_PATROL,
        min_qualifying_durations=MIN_QUALIFYING_DURATIONS,
    )
    return CoverageService(IntervalBuilder(), rule, EventLog(ShiftSchedule.from_file()))


def probe_times() -> list[datetime]:
    """Return every moment the computation is evaluated at, in order.

    Every five minutes of the shift, plus the seconds around each event and
    correction (when it happened and when the server received it), around
    the moments a visit starting there would qualify as a platform (10 s) or
    concourse (20 s) visit, and around the moment coverage ending there would
    run out. The shift start's own deadline is probed the same way.
    """
    moments = grid_times()
    for anchor in anchor_times():
        moments |= edge_times(anchor)
    return sorted(m for m in moments if SHIFT_START <= m <= EVALUATE_UNTIL)


def anchor_times() -> set[datetime]:
    """Return the shift start and when each event and correction happened.

    Entries with a ``received`` time contribute that moment as well.
    """
    entries = FIXTURE["events"] + FIXTURE["adjustments"]
    happened = {at(entry["at"]) for entry in entries}
    received = {at(entry["received"]) for entry in entries if "received" in entry}
    return {SHIFT_START} | happened | received


def grid_times() -> set[datetime]:
    """Return every ``STEP`` from the shift start up to ``EVALUATE_UNTIL``."""
    steps = int((EVALUATE_UNTIL - SHIFT_START) / STEP)
    return {SHIFT_START + STEP * index for index in range(steps + 1)}


def edge_times(anchor: datetime) -> set[datetime]:
    """Return the seconds around ``anchor`` where a result could change.

    Around the anchor itself, where a visit starting there would qualify,
    and where coverage ending there would run out.
    """
    deadline = anchor + TIME_UNTIL_NEXT_NEEDED_PATROL
    near_anchor = {anchor + offset for offset in AROUND + QUALIFYING}
    near_deadline = {deadline + offset for offset in AROUND}
    return near_anchor | near_deadline


def area_state(report: AreaCoverageReport) -> State:
    """Return the visible state of one area, without the evaluation time."""
    return {
        "covered_now": report.covered_now,
        "status": str(report.coverage_status),
        "last_covered_at": label(report.last_covered_at),
        "overdue_at": label(report.overdue_at),
        "stewards_now": sorted(
            STEWARD_NAMES.get(ref, str(ref)) for ref in report.current_steward_ids
        ),
        "episodes": [
            [label(episode.overdue_at), label(episode.cleared_at)]
            for episode in report.episodes
        ],
    }


def states(reports: list[StationCoverageReport]) -> dict[str, State]:
    """Return the state of every station and area, keyed by station/area ID."""
    result: dict[str, State] = {}
    for station in reports:
        result[station.station_id] = {"status": str(station.coverage_status)}
        for area in station.areas:
            result[f"{station.station_id}/{area.area.area_id}"] = area_state(area)
    return result


def check_overdue_by(reports: list[StationCoverageReport], now: datetime) -> None:
    """Assert ``overdue_by`` is the evaluation time minus ``overdue_at``.

    ``overdue_by`` changes every second, so it is checked here instead of
    being stored in the timeline.
    """
    for station in reports:
        for area in station.areas:
            assert area.as_of == now
            if area.overdue_at is None:
                assert area.overdue_by is None
            else:
                assert area.overdue_by == now - area.overdue_at


async def record_timeline(
    service: CoverageService, session: AsyncSession
) -> dict[str, list[State]]:
    """Evaluate the shift at every probe time and keep only the changes."""
    timeline: dict[str, list[State]] = {}
    for now in probe_times():
        reports = await service.compute_coverage_reports(session, now, SHIFT_START)
        check_overdue_by(reports, now)
        for key, state in states(reports).items():
            append_if_changed(timeline.setdefault(key, []), now, state)
    return dict(sorted(timeline.items()))


def append_if_changed(changes: list[State], now: datetime, state: State) -> None:
    """Append ``state`` from ``now`` unless it equals the last recorded state."""
    previous = dict(changes[-1]) if changes else {}
    previous.pop("from", None)
    if previous != state:
        changes.append({"from": label(now), **state})


async def record_known_at(
    service: CoverageService, session: AsyncSession
) -> dict[str, dict[str, State]]:
    """Return the end-of-shift states as the server knew them at each moment."""
    result: dict[str, dict[str, State]] = {}
    for clock in FIXTURE["known_at"]:
        reports = await service.compute_coverage_reports(
            session, EVALUATE_UNTIL, SHIFT_START, known_at=at(clock)
        )
        result[clock] = dict(sorted(states(reports).items()))
    return result


async def record(service: CoverageService, session: AsyncSession) -> dict[str, Any]:
    """Return the full characterisation of the fixture shift."""
    return {
        "fixture": FIXTURE_FILE.name,
        "shift_start": label(SHIFT_START),
        "evaluated_until": label(EVALUATE_UNTIL),
        "probes": len(probe_times()),
        "timeline": await record_timeline(service, session),
        "as_known_at": await record_known_at(service, session),
    }


def differences(expected: dict[str, Any], actual: dict[str, Any]) -> list[str]:
    """Return which parts of the characterisation changed, for the failure."""
    sections = ("timeline", "as_known_at")
    changed = [
        f"{section}[{key!r}]"
        for section in sections
        for key in changed_keys(expected.get(section, {}), actual.get(section, {}))
    ]
    other_expected = {k: v for k, v in expected.items() if k not in sections}
    other_actual = {k: v for k, v in actual.items() if k not in sections}
    return changed + changed_keys(other_expected, other_actual)


def changed_keys(expected: dict[str, Any], actual: dict[str, Any]) -> list[str]:
    """Return the keys whose values differ, including keys only one side has."""
    keys = expected.keys() | actual.keys()
    return [key for key in sorted(keys) if expected.get(key) != actual.get(key)]


def write_snapshot(characterisation: dict[str, Any]) -> None:
    """Overwrite the snapshot file with a freshly recorded characterisation."""
    SNAPSHOT_FILE.write_text(
        json.dumps(characterisation, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


async def test_coverage_matches_the_recorded_characterisation(service, session):
    """The whole coverage timeline of the fixture shift is unchanged."""
    actual = await record(service, session)

    if os.environ.get(UPDATE_ENV) == "1":
        write_snapshot(actual)
        pytest.skip(f"{SNAPSHOT_FILE.name} rewritten; review its diff before commit")

    expected = json.loads(SNAPSHOT_FILE.read_text(encoding="utf-8"))
    changed = differences(expected, actual)
    assert not changed, (
        "The coverage computation no longer matches the characterisation in "
        f"{SNAPSHOT_FILE.name}. Changed: {', '.join(changed)}. If this change "
        f"is intended, rerun with {UPDATE_ENV}=1 and review the snapshot diff."
    )


async def test_coverage_does_not_depend_on_storage_order(
    service, session, reversed_session
):
    """Storing the same events in reverse order gives the same timeline."""
    assert await record(service, reversed_session) == await record(service, session)
