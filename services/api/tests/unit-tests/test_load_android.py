"""Tests for ingesting the Android device registry and querying it."""

import json
from collections.abc import AsyncGenerator
from pathlib import Path
from uuid import UUID

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.ingest import (
    ANDROIDS_FILE,
    STATIONS_FILE,
    TRAINS_FILE,
    load_androids,
    load_reference_data,
)
from src.db.repository.android_device import get_android_device, get_android_devices

# Mock data shaped exactly like services/api/src/data/androids.v1.json.
DEVICE = {
    "android_id": "880e8400-e29b-41d4-a716-446655440001",
    "label": "android-1",
}

# A second device used to simulate "someone edited the data file".
EXTRA_DEVICE = {
    "android_id": "880e8400-e29b-41d4-a716-446655440002",
    "label": "android-2",
}

UNKNOWN_DEVICE_ID = UUID("880e8400-e29b-41d4-a716-446655440099")


def write_androids_file(path: Path, androids: list[dict]) -> Path:
    """Write the given device entries to a JSON file, like androids.v1.json."""
    path.write_text(json.dumps({"androids": androids}), encoding="utf-8")
    return path


def load_json(path: Path) -> dict:
    """Return the parsed JSON content of a data file."""
    return json.loads(path.read_text(encoding="utf-8"))


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    """Give every test a fresh in-memory database session."""
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    async with AsyncSession(engine) as session:
        yield session
    await engine.dispose()


@pytest.mark.asyncio
async def test_load_androids_registers_devices(session, tmp_path):
    """Ingesting a data file puts its devices in the registry."""
    path = write_androids_file(tmp_path / "androids.json", [DEVICE])

    await load_androids(session, path)

    devices = await get_android_devices(session)
    assert [str(device.android_id) for device in devices] == [DEVICE["android_id"]]
    assert devices[0].label == "android-1"


@pytest.mark.asyncio
async def test_reload_is_idempotent_and_picks_up_changes(session, tmp_path):
    """Reloading the same file changes nothing; edits to it take effect."""
    path = write_androids_file(tmp_path / "androids.json", [DEVICE])

    await load_androids(session, path)
    await load_androids(session, path)

    assert len(await get_android_devices(session)) == 1

    write_androids_file(path, [DEVICE, EXTRA_DEVICE])
    await load_androids(session, path)

    assert {device.label for device in await get_android_devices(session)} == {
        "android-1",
        "android-2",
    }

    write_androids_file(path, [EXTRA_DEVICE])
    await load_androids(session, path)

    devices = await get_android_devices(session)
    assert [device.label for device in devices] == ["android-2"]


@pytest.mark.asyncio
async def test_get_android_device_returns_none_for_unknown_id(session, tmp_path):
    """A registered ID resolves to its row; any other ID resolves to None."""
    path = write_androids_file(tmp_path / "androids.json", [DEVICE])
    await load_androids(session, path)

    found = await get_android_device(session, UUID(DEVICE["android_id"]))
    assert found is not None
    assert found.label == "android-1"
    assert await get_android_device(session, UNKNOWN_DEVICE_ID) is None


@pytest.mark.asyncio
async def test_load_reference_data_also_seeds_devices(session):
    """The startup loader registers every device from the shipped file."""
    await load_reference_data(session)

    expected = load_json(ANDROIDS_FILE)["androids"]
    devices = await get_android_devices(session)
    assert {str(device.android_id) for device in devices} == {
        device["android_id"] for device in expected
    }


def test_real_androids_file_matches_specification():
    """The shipped androids.v1.json has unique, valid device IDs and labels."""
    devices = load_json(ANDROIDS_FILE)["androids"]

    assert devices
    ids = [UUID(device["android_id"]) for device in devices]
    assert len(set(ids)) == len(ids)
    assert all(device["label"] for device in devices)


def test_real_androids_file_does_not_collide_with_beacons_or_trains():
    """No device ID is a patrol-area beacon, train beacon or train ID."""
    stations = load_json(STATIONS_FILE)
    trains = load_json(TRAINS_FILE)["trains"]
    androids = load_json(ANDROIDS_FILE)["androids"]
    android_ids = {device["android_id"] for device in androids}

    other_ids = {
        area["beacon_id"]
        for station in stations["stations"]
        for area in station["patrol_areas"]
    }
    other_ids |= {train["beacon_id"] for train in trains}
    other_ids |= {train["train_id"] for train in trains}

    assert not android_ids & other_ids
