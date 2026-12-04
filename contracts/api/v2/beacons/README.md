# Beacons API

Backend API contract for the beacon registry. The web dashboard uses it to
let the operator pick the beacon (`beacon_id`) an adjustment event is about,
using human-facing names instead of raw UUIDs.

## Endpoint

- `GET /api/v2/beacons` - every beacon with its label ([BeaconList](#data-models))

## Authorization

This endpoint requires the `adjustment_event_send` permission, granted to the
`controlRoomOperator` and `operations_administrator` roles. Requests without
a bearer token receive `401`; authenticated users without the permission
receive `403`.

## Data Models

### BeaconList

- `beacons`: Beacon[] (every beacon; station beacons first, sorted
  alphabetically by station name (then area kind), followed by train beacons
  sorted by slug

### Beacon

- `beacon_id`: string (UUID) (the beacon identifier; the value to send as
  `beacon_id` in connect/disconnect events and adjustments
- `label`: string (human-facing name: for a station beacon the station name
  and area kind (e.g. `"Vestamager (platform)"`); for a train beacon the
  train slug (e.g. `"train-1"`)
