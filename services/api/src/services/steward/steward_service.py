"""List the registered steward devices."""

from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import AndroidDevice
from src.db.repository.android_device import get_android_devices


class StewardService:
    """Read the steward phones (Android devices) registered in the database."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_stewards(self) -> list[AndroidDevice]:
        """Return every registered device, in database order."""
        return await get_android_devices(self._session)
