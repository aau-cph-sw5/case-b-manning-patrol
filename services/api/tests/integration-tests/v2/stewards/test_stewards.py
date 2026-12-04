"""Tests for GET /api/v2/stewards (StewardList)."""

from uuid import UUID

SEEDED_ANDROID_ID = "880e8400-e29b-41d4-a716-446655440001"


def test_stewards_lists_the_seeded_devices(client):
    response = client.get("/api/v2/stewards")

    assert response.status_code == 200
    stewards = response.json()["stewards"]
    assert len(stewards) > 0
    by_id = {s["android_id"]: s["label"] for s in stewards}
    assert UUID(SEEDED_ANDROID_ID) is not None
    assert by_id[SEEDED_ANDROID_ID] == "android-1"
    for steward in stewards:
        assert UUID(steward["android_id"])
        assert isinstance(steward["label"], str)


def test_stewards_requires_authentication(anon_client):
    response = anon_client.get("/api/v2/stewards")

    assert response.status_code == 401


def test_stewards_rejects_roles_without_adjustment_permission(client):
    response = client.get(
        "/api/v2/stewards", headers={"Authorization": "Bearer steward"}
    )

    assert response.status_code == 403
