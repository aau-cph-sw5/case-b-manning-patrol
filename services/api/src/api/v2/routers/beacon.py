"""Endpoint listing the beacons with human-facing labels."""

from typing import Annotated

from fastapi import APIRouter, Depends

from src.api.v2.dependencies import BeaconServiceDep
from src.api.v2.schemas.beacon import Beacon, BeaconList
from src.authorization.dependencies import require_permission
from src.security.current_user import User

router = APIRouter(tags=["beacon"])


@router.get("/beacons")
async def list_beacons(
    beacon_service: BeaconServiceDep,
    user: Annotated[User, Depends(require_permission("adjustment_event_send"))],
) -> BeaconList:
    """Return every beacon with a human-facing label.

    Station beacons are labelled with the station name and area kind
    (e.g. "Vestamager (platform)"); train beacons with the train slug
    (e.g. "train-1"). Station beacons come first, sorted alphabetically by
    station name, then train beacons sorted by slug. The web dashboard uses
    this to pick the beacon an adjustment is about instead of a raw UUID.
    """
    beacons = await beacon_service.list_beacons()
    return BeaconList(
        beacons=[Beacon(beacon_id=b.beacon_id, label=b.label) for b in beacons]
    )
