"""Queries for the registered Android devices."""

from uuid import UUID

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import AndroidDevice


async def get_android_device(
    session: AsyncSession, android_id: UUID
) -> AndroidDevice | None:
    """Return the registered device with this ID, or None if it is unknown."""
    result = await session.exec(
        select(AndroidDevice).where(AndroidDevice.android_id == android_id)
    )

    return result.first()


async def get_android_devices(session: AsyncSession) -> list[AndroidDevice]:
    """Return every registered device."""
    result = await session.exec(select(AndroidDevice))

    return list(result.all())
