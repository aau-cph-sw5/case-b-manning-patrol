# Stewards API

Backend API contract for the registry of steward devices. The web dashboard
uses it to let the operator pick the steward (`android_id`) an adjustment
event is about, instead of typing a raw UUID.

## Endpoint

- `GET /api/v2/stewards` - every registered Android device
  ([StewardList](#data-models))

## Authorization

This endpoint requires the `adjustment_event_send` permission, granted to the
`controlRoomOperator` and `operations_administrator` roles. Requests without
a bearer token receive `401`; authenticated users without the permission
receive `403`.

## Data Models

### StewardList

- `stewards`: Steward[] — every registered device, in no guaranteed order

### Steward

- `android_id`: string (UUID) — the steward's device identifier; the value to
  send as `android_id` in ingestion and adjustment events
- `label`: string — human-readable device label, e.g. `"android-1"`
