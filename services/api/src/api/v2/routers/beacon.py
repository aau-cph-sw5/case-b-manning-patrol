"""Endpoint listing the beacons with human-facing labels."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlmodel import select

from src.api.v2.dependencies import AsyncDbSessionDep
from src.api.v2.schemas.beacon import Beacon, BeaconList
from src.authorization.dependencies import require_permission
from src.db.models import Station
from src.db.repository.patrol_area import get_patrol_areas
from src.db.repository.train import get_trains
from src.domain.patrol_area import AreaKind
from src.security.current_user import User

router = APIRouter(tags=["beacon"])

# Danish labels for the area kinds shown in the dashboard dropdown
AREA_KIND_LABELS = {AreaKind.PLATFORM: "platform", AreaKind.CONCOURSE: "forhal"}


def _station_beacon(area, station_names: dict[str | None, str]) -> Beacon | None:
    """Label a station beacon with the station name and area kind."""
    if area.beacon_id is None:
        return None
    station_name = station_names.get(area.station_id) or str(area.station_id)
    kind_label = AREA_KIND_LABELS.get(area.area_kind, area.area_kind)
    return Beacon(
        beacon_id=area.beacon_id,
        label=f"{station_name} ({kind_label})",
    )


@router.get("/beacons")
async def list_beacons(
    session: AsyncDbSessionDep,
    user: Annotated[User, Depends(require_permission("adjustment_event_send"))],
) -> BeaconList:
    """Return every beacon with a human-facing label.

    Station beacons are labelled with the station name and area kind
    (e.g. "Vestamager (platform)"); train beacons with the train slug
    (e.g. "train-1"). Station beacons come first, sorted alphabetically by
    station name, then train beacons sorted by slug. The web dashboard uses
    this to pick the beacon an adjustment is about instead of a raw UUID.
    """
    areas = await get_patrol_areas(session)
    stations = (await session.exec(select(Station))).all()
    station_names = {station.id: station.name for station in stations}
    trains = await get_trains(session)

    station_beacons = sorted(
        (
            beacon
            for area in areas
            if (beacon := _station_beacon(area, station_names)) is not None
        ),
        key=lambda beacon: beacon.label.casefold(),
    )
    train_beacons = sorted(
        (Beacon(beacon_id=train.beacon_id, label=train.slug) for train in trains),
        key=lambda beacon: beacon.label.casefold(),
    )
    return BeaconList(beacons=[*station_beacons, *train_beacons])
