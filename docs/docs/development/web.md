# Web Dashboard

Control-room dashboard (Vite + React + TypeScript).

**Location:** `apps/web/`

Setup, tool versions, scripts, project structure, the dev-server proxy and auth
configuration (`VITE_ROLE`) live in the local
[`apps/web/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/apps/web/README.md)
— they are intentionally not duplicated here.

## Backend connection

The dashboard talks to the backend over the versioned `/api/v2` contracts:

- SSE `GET /api/v2/dashboard/stream` — station coverage snapshots
- SSE `GET /api/v2/trains/stream` — train manning
- REST `GET`/`POST /api/v2/config/at-risk-threshold` and
  `GET /api/v2/coverage/at-risk-count`

See [Architecture](../architecture.md) for the component and sequence views and
the [Contracts Guide](contracts.md) for the schemas.
