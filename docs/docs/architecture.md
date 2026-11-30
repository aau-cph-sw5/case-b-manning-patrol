# Architecture

The Manning/Patrol Compliance System documents steward presence and patrol
activity in the Copenhagen Metro during night operation. It consists of three
deployable components that communicate through versioned contracts in
`contracts/`.

## System Context

```mermaid
flowchart LR
  subgraph actors
    Steward["Steward<br/>(carries the phone)"]
    Operator["Control room operator<br/>(web dashboard)"]
  end

  subgraph system["Manning/Patrol Compliance System"]
    App["Android steward app<br/>(Expo SDK 58 / React Native)"]
    API["Backend API<br/>(Python 3.13 / FastAPI)"]
    Web["Web dashboard<br/>(Vite + React 19)"]
    DB[("PostgreSQL<br/>append-only event store")]
    App --> API
    API --> DB
    API -->|"SSE: dashboard + trains streams"| Web
    API -->|"SSE: dashboard stream"| App
  end

  Beacons["BLE beacons<br/>(one per area; trains planned)"] -.->|"scanned by phone<br/>(mock today — see limitations)"| App
  Steward --> App
  Operator --> Web
```

Actors: the **steward** (via the Android app) and the **control room operator**
(via the web dashboard). External hardware: the BLE beacons fixed in station
areas. Hosting: Ucloud (AAU) for staging (ADR-0005). Beacon scanning in the app
is currently simulated — see [Known Limitations](limitations.md).

## Components

### Android App (Steward Client)
**Location:** `apps/android/` · **Stack:** Expo SDK 58, React Native, TypeScript

The steward-facing mobile app that:
- Produces beacon connect/disconnect events through the `BeaconScanner`
  interface (currently only the mock implementation — see
  [Known Limitations](limitations.md))
- Manages patrol sessions (start/stop) and posts them to the backend
- Posts connection events to `POST /api/v2/connection/connect|disconnect`
  (`src/api/postConnectionEvent.ts`)
- Receives the dashboard SSE stream (`src/api/stationEventStream.ts`)

### Backend API
**Location:** `services/api/` · **Stack:** Python 3.13, FastAPI, SQLModel,
PostgreSQL (Alembic migrations)

The central service that:
- Ingests positioning, patrol-session and adjustment events into the
  append-only, hash-chained event store (ADR-0008, ADR-0014)
- Computes compliance: patrol coverage per area (`services/station_coverage/`)
  and train manning (`services/train_manning/`)
- Serves the web dashboard over two SSE streams (`/api/v2/dashboard/stream`,
  `/api/v2/trains/stream` — ADR-0012) plus REST endpoints (config, at-risk,
  health, patrol records)
- Enforces role-based access (`authorization/`, `security/`)

All routers are mounted under `/api/v2` (`src/main.py`); v1 contracts remain in
`contracts/api/v1/` for reference but no v1 routers are mounted.

### Web Dashboard
**Location:** `apps/web/` · **Stack:** Vite 8, React 19, TypeScript

The control-room dashboard that:
- Shows real-time compliance (trains manned ≥ 70%, areas patrolled within a
  rolling 60 minutes) via the dashboard and trains SSE streams
- Surfaces at-risk and overdue stations and episodes via REST
- Keeps the last known state in localStorage and degrades gracefully when the
  backend is unreachable

## Component Diagram

```mermaid
flowchart TB
  subgraph android["apps/android"]
    Scanner["BeaconScanner<br/>(mock impl.)"]
    Session["Patrol session UI"]
    Post["postConnectionEvent<br/>POST /api/v2/connection/*"]
    SSE1["stationEventStream<br/>GET /api/v2/dashboard/stream"]
  end

  subgraph web["apps/web"]
    SSE2["useDashboardStream / useTrainStream<br/>GET /api/v2/dashboard/stream, /api/v2/trains/stream"]
    REST["configApi, atRiskCountApi<br/>REST /api/v2/*"]
  end

  subgraph api["services/api (FastAPI, /api/v2)"]
    Routers["routers: connection, patrol_session,<br/>dashboard_stream, trains_stream,<br/>config, at_risk_tracker, adjustment,<br/>patrol_record, health"]
    Services["services: station_coverage, train_manning,<br/>event_store, hash_chain, compliance, ..."]
    Repos["db/repository"]
    Auth["authorization / security"]
  end

  DB[("PostgreSQL<br/>event store + config")]
  Contracts["contracts/api/v2<br/>(OpenAPI, versioned)"]

  Scanner --> Post
  Session --> Post
  Post -->|"JSON events"| Routers
  SSE1 -->|"SSE"| Routers
  SSE2 -->|"SSE"| Routers
  REST -->|"REST"| Routers
  Routers --> Auth
  Routers --> Services
  Services --> Repos
  Repos --> DB
  Routers -.->|"defined by"| Contracts
```

## Event Flow (Sequence)

How one beacon sighting travels through the system:

```mermaid
sequenceDiagram
  autonumber
  participant B as BLE beacon (area)
  participant A as Android app (BeaconScanner)
  participant API as Backend API
  participant ES as Event store (PostgreSQL)
  participant COV as Coverage service
  participant W as Web dashboard

  B-->>A: beacon advertisement
  A->>API: POST /api/v2/connection/connect {beacon_id, timestamp}
  API->>ES: append event (hash-chained)
  API->>COV: recompute area coverage
  COV-->>API: covered_now / overdue_at
  API-->>W: SSE dashboard event (all stations)
  Note over W: card updates without reload
```

The phone is the source of truth for event time (ADR-0004); the backend pairs
connect/disconnect into records and decides what counts as a patrol
(ADR-0010).

## Key Design Decisions

| Decision | ADR | Summary |
|----------|-----|---------|
| Positioning Interface | [ADR-0004](adr/0004-positioning-interface-contract.md) | Observation events from the phone; phone clock is source of truth |
| Database | [ADR-0007](adr/0007-database-decision.md) | PostgreSQL for relational + JSONB flexibility |
| Event Store | [ADR-0008](adr/0008-append-only-event-store-decision.md) | Append-only event store, no update/delete paths |
| Hash chain | [ADR-0014](adr/0014-hash-chained-event-store.md) | Tamper-evident chaining over the event store |
| Real-time Updates | [ADR-0011](adr/00011-server-sent-events.md) | SSE for one-way server→client push |
| Train Manning Stream | [ADR-0012](adr/0012-train-manning-stream.md) | Trains on their own SSE stream; stations shared with Android |
| Shift Boundary | [ADR-0015](adr/0015-shift-boundery-decision.md) | When a shift flips from current to historical |
| Hosting | [ADR-0005](adr/0005-hosting-platform.md) | Ucloud (AAU) as staging environment |

## Compliance Rules

The system enforces two contractual requirements:

1. **Manning:** Trains must be manned ≥ 70% of running time
2. **Patrol:** Every station level (concourse, platform) must be patrolled at least once per rolling 60 minutes

Coverage is computed from the append-only event store, with late-arriving reports
handled per [ADR-0009](adr/0009-late-arriving-report-rule.md).

### Manning percentages on the trains stream

The backend reports the manning ratio per stream event on `GET api/v2/trains/stream` as three fields: `manning_percent` (all trains), `m1m2_manning_percent` and `m3m4_manning_percent` (trains whose `line` contains M1/M2 or M3/M4). The ratio is manned time over running time, and the fields distinguish "no data" from "no manning":

- **null** when the group has no running time at all (e.g. no M3/M4 train has run yet) — there is nothing to compute a ratio against
- **0** when the group has running time but no manned time — the trains genuinely ran unmanned

See `contracts/api/v2/positioning-interface/README.md` for the full payload.

## Contracts

All inter-component communication goes through versioned OpenAPI contracts in
`contracts/`:

```
contracts/api/
├── v1/                          # Initial versions (legacy, no routers mounted)
│   ├── positioning-interface/   # Observation events (simulator)
│   └── positioning-ingestion/   # Connection events from Android
└── v2/                          # Current versions
    ├── positioning-interface/   # Dashboard + trains SSE streams
    ├── positioning-ingestion/   # Patrol session + connection events
    ├── positioning-adjustment/  # Manual adjustments (draft)
    ├── patrol-record/           # Patrol record status
    ├── report/                  # Compliance report
    └── health/                  # Health check endpoints
```

See [Contracts Guide](development/contracts.md) for versioning rules.
