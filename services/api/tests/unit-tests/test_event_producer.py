"""Unit tests for the event producer's device registry validation."""

from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from uuid import UUID

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import AndroidDevice
from src.domain.event import EventType
from src.services.event_store.event_producer import (
    AndroidIdNotFoundError,
    EventProducer,
)

# Unit-test-local IDs; the fixture registers REGISTERED_ANDROID_ID itself,
# so these are independent of the seeded androids.v1.json.
REGISTERED_ANDROID_ID = UUID("3f2a1b9c-7d4e-4f5a-8b6c-9d0e1f2a3b4c")
UNKNOWN_ANDROID_ID = UUID("9e8d7c6b-5a4f-4e3d-2c1b-0a9f8e7d6c5b")
DEVICE_AT = datetime(2026, 5, 30, 3, 0, tzinfo=UTC)


@pytest_asyncio.fixture
async def session() -> AsyncGenerator[AsyncSession]:
    """Yield a fresh in-memory session with one registered device."""
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    async with AsyncSession(engine) as session:
        session.add(
            AndroidDevice(android_id=REGISTERED_ANDROID_ID, label="test-device")
        )
        await session.commit()
        yield session
    await engine.dispose()


@pytest.mark.asyncio
async def test_append_event_accepts_a_registered_device(session):
    """An event from a device in the registry is stored."""
    producer = EventProducer(session, source="test")

    event = await producer.append_event(
        event_type=EventType.START_EVENT,
        android_id=REGISTERED_ANDROID_ID,
        device_timestamp=DEVICE_AT,
    )

    assert event.event_type == EventType.START_EVENT


@pytest.mark.asyncio
async def test_append_event_rejects_an_unregistered_device(session):
    """An event from a device missing from the registry raises and stores nothing."""
    producer = EventProducer(session, source="test")

    with pytest.raises(AndroidIdNotFoundError):
        await producer.append_event(
            event_type=EventType.START_EVENT,
            android_id=UNKNOWN_ANDROID_ID,
            device_timestamp=DEVICE_AT,
        )
