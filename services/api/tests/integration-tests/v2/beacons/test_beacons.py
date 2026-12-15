"""Tests for GET /api/v2/beacons (BeaconList)."""

from uuid import UUID

from sqlmodel.ext.asyncio.session import AsyncSession

from src.db.ingest import load_stations, load_trains

STATION_BEACON_ID = "660e8400-e29b-41d4-a716-446655440001"
STATION_CONCOURSE_BEACON_ID = "660e8400-e29b-41d4-a716-446655440081"
TRAIN_BEACON_ID = "660e8400-e29b-41d4-a716-446655440101"


async def test_beacons_lists_station_and_train_beacons_with_labels(client, db_engine):
    async with AsyncSession(db_engine) as session:
        await load_stations(session)
        await load_trains(session)
        await session.commit()

    response = client.get("/api/v2/beacons")

    assert response.status_code == 200
    beacons = response.json()["beacons"]
    by_id = {b["beacon_id"]: b["label"] for b in beacons}
    # Station beacon: station name and area kind
    assert by_id[STATION_BEACON_ID] == "Vestamager (platform)"
    # Concourse areas are labelled "forhal" in the dashboard
    assert by_id[STATION_CONCOURSE_BEACON_ID] == "Vestamager (forhal)"
    # Train beacon: the train slug
    assert by_id[TRAIN_BEACON_ID] == "train-1"
    for beacon_id in by_id:
        assert UUID(beacon_id)

    # Station beacons first, alphabetical by station name, then trains by slug
    station_labels = [b["label"] for b in beacons if " (" in b["label"]]
    train_labels = [b["label"] for b in beacons if " (" not in b["label"]]
    assert station_labels == sorted(station_labels, key=str.casefold)
    assert train_labels == sorted(train_labels, key=str.casefold)
    assert beacons[: len(station_labels)] == [b for b in beacons if " (" in b["label"]]


def test_beacons_requires_authentication(anon_client):
    response = anon_client.get("/api/v2/beacons")

    assert response.status_code == 401


def test_beacons_rejects_roles_without_adjustment_permission(client):
    response = client.get(
        "/api/v2/beacons", headers={"Authorization": "Bearer steward"}
    )

    assert response.status_code == 403
