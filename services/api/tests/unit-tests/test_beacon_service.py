"""Unit tests for BeaconService."""

from collections.abc import AsyncGenerator
from uuid import uuid4

import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db import models  # noqa: F401  registers table metadata
from src.db.models import PatrolArea, Station, Train
from src.domain.patrol_area import AreaKind
from src.services.beacon.beacon_service import BeaconService, LabelledBeacon


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    async with AsyncSession(engine) as session:
        yield session
    await engine.dispose()


async def test_returns_empty_list_when_no_beacons(session: AsyncSession):
    assert await BeaconService(session).list_beacons() == []


async def test_labels_station_beacon_with_station_name_and_area_kind(
    session: AsyncSession,
):
    platform_id, concourse_id = uuid4(), uuid4()
    session.add(Station(id="VAM", name="Vestamager"))
    session.add(
        PatrolArea(
            beacon_id=platform_id,
            station_id="VAM",
            area_id="VAM-P",
            area_kind=AreaKind.PLATFORM,
        )
    )
    session.add(
        PatrolArea(
            beacon_id=concourse_id,
            station_id="VAM",
            area_id="VAM-C",
            area_kind=AreaKind.CONCOURSE,
        )
    )
    await session.commit()

    beacons = await BeaconService(session).list_beacons()

    assert set(beacons) == {
        LabelledBeacon(beacon_id=platform_id, label="Vestamager (platform)"),
        LabelledBeacon(beacon_id=concourse_id, label="Vestamager (forhal)"),
    }


async def test_labels_train_beacon_with_train_slug(session: AsyncSession):
    beacon_id = uuid4()
    session.add(Train(train_id=uuid4(), slug="train-1", beacon_id=beacon_id))
    await session.commit()

    beacons = await BeaconService(session).list_beacons()

    assert beacons == [LabelledBeacon(beacon_id=beacon_id, label="train-1")]


async def test_lists_stations_first_then_trains_each_sorted_ignoring_case(
    session: AsyncSession,
):
    session.add(Station(id="NOR", name="Nørreport"))
    session.add(Station(id="AMA", name="amager Strand"))
    session.add(
        PatrolArea(
            beacon_id=uuid4(),
            station_id="NOR",
            area_id="NOR-P",
            area_kind=AreaKind.PLATFORM,
        )
    )
    session.add(
        PatrolArea(
            beacon_id=uuid4(),
            station_id="AMA",
            area_id="AMA-P",
            area_kind=AreaKind.PLATFORM,
        )
    )
    session.add(Train(train_id=uuid4(), slug="Train-2", beacon_id=uuid4()))
    session.add(Train(train_id=uuid4(), slug="train-1", beacon_id=uuid4()))
    await session.commit()

    beacons = await BeaconService(session).list_beacons()

    assert [beacon.label for beacon in beacons] == [
        "amager Strand (platform)",
        "Nørreport (platform)",
        "train-1",
        "Train-2",
    ]
