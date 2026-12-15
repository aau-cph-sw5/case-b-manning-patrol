"""Response bodies for the beacons endpoint."""

from uuid import UUID

from pydantic import BaseModel


class Beacon(BaseModel):
    """A beacon with the human-facing label the dashboard shows for it."""

    beacon_id: UUID
    label: str


class BeaconList(BaseModel):
    """Every beacon, so clients can pick a ``beacon_id`` by name."""

    beacons: list[Beacon]
