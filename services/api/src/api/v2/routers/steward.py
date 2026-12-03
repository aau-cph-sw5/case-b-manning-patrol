"""Endpoint listing the registered steward devices."""

from typing import Annotated

from fastapi import APIRouter, Depends

from src.api.v2.dependencies import AsyncDbSessionDep
from src.api.v2.schemas.steward import Steward, StewardList
from src.authorization.dependencies import require_permission
from src.db.repository.android_device import get_android_devices
from src.security.current_user import User

router = APIRouter(tags=["steward"])


@router.get("/stewards")
async def list_stewards(
    session: AsyncDbSessionDep,
    user: Annotated[User, Depends(require_permission("adjustment_event_send"))],
) -> StewardList:
    """Return every registered Android device with its label.

    The web dashboard uses this to let the operator pick the steward an
    adjustment is about instead of typing a raw UUID.
    """
    devices = await get_android_devices(session)
    return StewardList(
        stewards=[Steward(android_id=d.android_id, label=d.label) for d in devices]
    )
