"""List every beacon with the label the dashboard shows for it."""

from dataclasses import dataclass
from uuid import UUID

from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.models import PatrolArea
from src.db.repository.patrol_area import get_patrol_areas
from src.db.repository.station import get_stations
from src.db.repository.train import get_trains
from src.domain.patrol_area import AreaKind

AREA_KIND_LABELS = {AreaKind.PLATFORM: "platform", AreaKind.CONCOURSE: "forhal"}


@dataclass(frozen=True)
class LabelledBeacon:
    """A beacon ID paired with its human-facing label."""

    beacon_id: UUID
    label: str


class BeaconService:
    """Label station and train beacons so clients can pick one by name."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_beacons(self) -> list[LabelledBeacon]:
        """Return every beacon, station beacons first, then train beacons.

        Station beacons are labelled with the station name and area kind
        (e.g. "Vestamager (platform)") and patrol areas without a beacon are
        left out. Train beacons are labelled with the train slug. Each group
        is sorted by label, case-insensitively.
        """
        station_beacons = await self._station_beacons()
        train_beacons = await self._train_beacons()
        return [*station_beacons, *train_beacons]

    async def _station_beacons(self) -> list[LabelledBeacon]:
        areas = await get_patrol_areas(self._session)
        stations = await get_stations(self._session)
        station_names = {station.id: station.name for station in stations}
        beacons = (
            beacon
            for area in areas
            if (beacon := self._label_area(area=area, station_names=station_names))
            is not None
        )
        return sorted(beacons, key=lambda beacon: beacon.label.casefold())

    async def _train_beacons(self) -> list[LabelledBeacon]:
        trains = await get_trains(self._session)
        beacons = (
            LabelledBeacon(beacon_id=train.beacon_id, label=train.slug)
            for train in trains
        )
        return sorted(beacons, key=lambda beacon: beacon.label.casefold())

    @staticmethod
    def _label_area(
        area: PatrolArea, station_names: dict[str | None, str]
    ) -> LabelledBeacon | None:
        """Label a station beacon, or return None if the area has no beacon.

        Falls back to the station ID when the station has no name.
        """
        if area.beacon_id is None:
            return None
        station_name = station_names.get(area.station_id) or str(area.station_id)
        kind_label = AREA_KIND_LABELS.get(area.area_kind, area.area_kind)
        return LabelledBeacon(
            beacon_id=area.beacon_id, label=f"{station_name} ({kind_label})"
        )
