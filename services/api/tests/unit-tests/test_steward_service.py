"""Unit tests for StewardService."""

from collections.abc import AsyncGenerator
from uuid import uuid4

import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db import models  # noqa: F401  registers table metadata
from src.db.models import AndroidDevice
from src.services.steward.steward_service import StewardService


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    async with AsyncSession(engine) as session:
        yield session
    await engine.dispose()


async def test_returns_empty_list_when_no_devices(session: AsyncSession):
    assert await StewardService(session).list_stewards() == []


async def test_returns_every_registered_device(session: AsyncSession):
    first_id, second_id = uuid4(), uuid4()
    session.add(AndroidDevice(android_id=first_id, label="Steward phone 1"))
    session.add(AndroidDevice(android_id=second_id, label="Steward phone 2"))
    await session.commit()

    stewards = await StewardService(session).list_stewards()

    assert {(s.android_id, s.label) for s in stewards} == {
        (first_id, "Steward phone 1"),
        (second_id, "Steward phone 2"),
    }
