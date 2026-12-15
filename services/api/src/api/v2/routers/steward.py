"""Endpoint listing the registered steward devices."""

from typing import Annotated

from fastapi import APIRouter, Depends

from src.api.v2.dependencies import StewardServiceDep
from src.api.v2.schemas.steward import Steward, StewardList
from src.authorization.dependencies import require_permission
from src.security.current_user import User

router = APIRouter(tags=["steward"])


@router.get("/stewards")
async def list_stewards(
    steward_service: StewardServiceDep,
    user: Annotated[User, Depends(require_permission("adjustment_event_send"))],
) -> StewardList:
    """Return every registered Android device with its label.

    The web dashboard uses this to let the operator pick the steward an
    adjustment is about instead of typing a raw UUID.
    """
    devices = await steward_service.list_stewards()
    return StewardList(
        stewards=[Steward(android_id=d.android_id, label=d.label) for d in devices]
    )
