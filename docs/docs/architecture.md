# Architecture

The Manning/Patrol Compliance System documents steward presence and patrol
activity in the Copenhagen Metro during night operation. It consists of three
deployable units — an Android steward app, a backend API and a web dashboard —
that communicate through versioned contracts in `contracts/`.

## How to read the diagrams

The three diagrams below each serve a distinct purpose and use the same names
for the same things:

| Diagram | Purpose | Perspective |
|---------|---------|-------------|
| System Context | External actors, external devices and the system boundary | Black-box, outside-in |
| Logical Component Diagram | Static structure: deployment units, logical components, dependencies | Inside the system |
| Sequence Diagrams | Dynamic behaviour: how one event travels through the system, in what order | Runtime view |

The Logical Component Diagram is a **pragmatic logical view**, not a strict
UML component diagram: Mermaid has no lollipop (provided/required interface)
notation, so interfaces are named on the dependency edges instead, and interface
realization is shown as a dashed `implements` edge. All
statements below were verified against the source code in this repository; where
something is only decided or planned, it is marked as such and cross-referenced
to [Known Limitations](limitations.md).

## System Context

```mermaid
flowchart LR
  subgraph external["External to the system"]
    Steward["Steward<br/>(metro employee, night shift)"]
    Operator["Control-room operator"]
    Beacons["BLE beacons in station areas and trains<br/>(physical hardware)"]
  end

  System["Manning/Patrol Compliance System"]

  Steward -->|"works a patrol shift, reported via the Android app<br/>(beacon input is simulated today — see limitations)"| System
  Operator -->|"monitors and configures compliance<br/>via the web dashboard"| System
  Beacons -.->|"BLE advertisements — PLANNED integration:<br/>the scanner is mocked today (Known Limitations)"| System
```

Solid arrows are integrations that exist today; the dashed arrow is planned.
The system boundary encloses the Android steward app, the backend API and the
web dashboard; databases, protocols and technologies are deliberately not shown
here — they belong to the component diagram below. Hosting: Ucloud (AAU) for
staging (ADR-0005).

## Components

### Android App (Steward Client)
**Location:** `apps/android/` · **Stack:** Expo SDK 58, React Native, TypeScript

The steward-facing mobile app that:
- Produces beacon connect/disconnect events through the `BeaconScanner`
  interface — currently only `MockBeaconScanner` is implemented
  (`src/services/beacon/`); a real BLE scanner is planned behind the same
  interface (see [Known Limitations](limitations.md))
- Confirms raw scanner events (3 s connect / 10 s disconnect) and forwards them
  with `postConnectionEvent` to `POST /api/v2/connection/connect|disconnect`
  (`src/api/postConnectionEvent.ts`), carrying the **device timestamp**
- Manages patrol sessions and posts them to `/api/v2/patrol-session/start|stop`
  (`src/api/postPatrolSessionEvent.ts`)
- Subscribes to the dashboard SSE stream via `connectToStationUpdates`
  (`src/api/stationEventStream.ts`, `GET /api/v2/dashboard/stream`)

### Backend API
**Location:** `services/api/` · **Stack:** Python 3.13, FastAPI, SQLModel,
PostgreSQL (Alembic migrations)

The central service that:
- Ingests connection, patrol-session and adjustment events into the
  append-only, hash-chained event store (`services/event_store/`,
  `services/hash_chain/` — ADR-0008, ADR-0014)
- Recomputes station coverage (`services/station_coverage/`) and train manning
  (`services/train_manning/`) **after every ingested event and every 5 seconds
  on a clock tick** (`main.py` lifespan) — the SSE streams never compute
  anything, they only broadcast the latest result
- Serves two SSE streams (`/api/v2/dashboard/stream`, `/api/v2/trains/stream` —
  ADR-0011, ADR-0012) plus REST endpoints (config, at-risk count, patrol
  records, adjustments, health)
- Guards every endpoint with RBAC permissions (`authorization/`, `security/`);
  the bearer token is currently just the role claim (dev placeholder, see
  [Known Limitations](limitations.md))

All routers are mounted under `/api/v2` (`src/main.py`); v1 contracts remain in
`contracts/api/v1/` for reference but no v1 routers are mounted.

### Web Dashboard
**Location:** `apps/web/` · **Stack:** Vite 8, React 19, TypeScript

The control-room dashboard that:
- Shows real-time compliance (trains manned ≥ 70%, every station level
  patrolled within a rolling 60 minutes) via the dashboard and trains SSE
  streams (`useDashboardStream`, `useTrainStream`)
- Configures the at-risk threshold and polls the at-risk episode count over
  REST (`configApi` `GET/POST /api/v2/config/at-risk-threshold`,
  `atRiskCountApi` `GET /api/v2/coverage/at-risk-count` every 30 s)
- Keeps the last known state in localStorage and degrades gracefully when the
  backend is unreachable

## Logical Component Diagram

A logical view of the static structure. Each subgraph is a genuine
**deployment unit** — its own package, its own CI job (`.github/workflows/`:
`ci-frontend.yml` runs a matrix over `apps/web` and `apps/android`,
`ci-backend.yml` covers `services/api`) and its own runtime (Expo app, Vite
static build, uvicorn service) — and the boxes inside are **logical components**
at a consistent level of abstraction. Arrows are structural dependencies and
point from the dependent component to the one it uses (verified against the
imports and calls in the source); edge labels name the interface and who
initiates the communication.

```mermaid
flowchart TB
  subgraph android["Deployment unit: Android steward app — apps/android, Expo SDK 58"]
    direction TB
    Iface["BeaconScanner interface<br/>(src/types/BeaconScanner.ts)"]
    Mock["MockBeaconScanner<br/>(only implementation today)"]
    Orch["Scan orchestration<br/>(useBeaconScanner)"]
    SessionUI["Patrol session UI<br/>(app/(tabs)/index.tsx)"]
    AndroidApi["API client<br/>postConnectionEvent, postPatrolSessionEvent"]
    AndroidSse["SSE client<br/>(connectToStationUpdates)"]
  end

  subgraph web["Deployment unit: Web dashboard — apps/web, Vite 8 + React 19"]
    direction TB
    DashUI["Dashboard UI<br/>(Dashboard.tsx)"]
    WebSse["SSE hooks<br/>useDashboardStream, useTrainStream"]
    WebApi["REST client<br/>configApi, atRiskCountApi (polled 30 s)"]
  end

  subgraph api["Deployment unit: Backend API — services/api, FastAPI, uvicorn"]
    direction TB
    Routers["routers: connection, patrol_session, adjustment,<br/>dashboard_stream, trains_stream, config,<br/>at_risk_tracker, patrol_record, health"]
    Auth["authorization + security<br/>require_permission (RBAC) on every endpoint"]
    Services["services: event_store + hash_chain,<br/>station_coverage, train_manning,<br/>patrol_record, compliance, config"]
    Repos["db/repository"]
  end

  DB[("PostgreSQL<br/>append-only, hash-chained event store<br/>+ config and logs")]
  Contracts["contracts/api/v2<br/>hand-maintained OpenAPI schema.json<br/>per service, no code generation"]

  Mock -.->|implements| Iface
  SessionUI --> Orch
  SessionUI --> AndroidSse
  Orch --> Iface
  Orch --> AndroidApi
  DashUI --> WebSse
  DashUI --> WebApi

  AndroidApi -->|"HTTP POST /api/v2/connection/*, /patrol-session/*, /adjustment<br/>client-initiated request/response, 201 on success"| Routers
  AndroidSse -->|"SSE GET /api/v2/dashboard/stream<br/>client opens connection, server pushes events"| Routers
  WebApi -->|"HTTP GET/POST /api/v2/config/*, /coverage/*<br/>client-initiated"| Routers
  WebSse -->|"SSE GET /api/v2/dashboard/stream, /api/v2/trains/stream<br/>client opens connection, server pushes events"| Routers

  Routers --> Auth
  Routers --> Services
  Services --> Repos
  Repos --> DB
  Routers -.->|"endpoints defined by"| Contracts
```

The API effectively **provides two interfaces** to its clients: a REST
interface for ingestion and configuration (required by both apps' API clients,
request/response) and SSE stream interfaces for live state (required by the SSE
clients; the client initiates the HTTP connection, but the server initiates each
event on it). Internally, routers depend on authorization (`require_permission`)
and on services; services depend on `db/repository`, which is the only layer
touching PostgreSQL. The contracts in `contracts/api/v2` are the interface
definition of record — hand-maintained OpenAPI `schema.json` files with no code
generation; clients and the API hand-write their models against them (FastAPI
additionally serves an auto-generated `/openapi.json` from the code, used in
tests). Logical components are not the same as deployment units or repository
directories: e.g. `station_coverage` is one logical service spread over several
modules, deployed inside the single API unit.

## Event Flow (Sequence Diagrams)

How one beacon sighting travels through the system **as it is implemented
today** (the scanner is a mock — a real BLE advertisement is the planned
equivalent). Split into two diagrams for readability: ingestion first, then
compliance computation and dashboard delivery.

### 1. Event ingestion

```mermaid
sequenceDiagram
  autonumber
  participant SC as MockBeaconScanner (as-is)
  participant A as Android app
  participant API as Backend API (/api/v2)
  participant ES as Event store (PostgreSQL)

  SC->>A: simulated connect event (fixture replay)
  A->>API: POST /api/v2/connection/connect<br/>body: android_id, beacon_id, timestamp (device clock, ADR-0004)
  activate API
  API->>ES: validate + append event + hash-chain link<br/>(commit, server time stamped separately)
  API-->>A: HTTP 201 Created — StoredEvent
  deactivate API

  Note over API: Errors: 400 invalid event, 401 missing/invalid bearer token,<br/>403 role lacks permission (require_permission)
```

### 2. Compliance computation and dashboard updates

```mermaid
sequenceDiagram
  autonumber
  participant W as Web dashboard
  participant API as Backend API (/api/v2)
  participant ES as Event store (PostgreSQL)
  participant COV as Coverage updater
  participant TM as Train manning updater
  participant BC as SSE broadcasters

  Note over W,API: The SSE connection must already be open before events can be pushed.<br/>On connect, the server sends the latest snapshot immediately.
  W->>API: GET /api/v2/dashboard/stream (SSE, Bearer role token)
  API-->>W: 200 OK, text/event-stream + snapshot

  Note over API,BC: After every ingested event the router awaits the two refreshes sequentially<br/>(coverage first, then train manning — no concurrency, so no par fragment).<br/>Both also run every 5 s from a clock tick (CoverageClockTick in main.py),<br/>so overdue areas appear even without new events. The SSE streams never compute anything.
  API->>COV: refresh() — recompute coverage for the current shift
  COV->>ES: read events in the rolling 60-min window per level (ADR-0010)
  COV-)BC: publish coverage reports (async)
  API->>TM: refresh() — recompute train manning
  TM-)BC: publish train manning (async)
  BC-)W: SSE "dashboard" event on /dashboard/stream (server push, not a reply)
  BC-)W: SSE "trains" event on /trains/stream (server push, not a reply)
```

Message notation: `->>` is a synchronous call, `-->>` is a reply, `-)` is an
asynchronous push (SSE events are server-initiated pushes on an
already-established connection, never replies). The phone is the source of
truth for the **event time** (ADR-0004): the app sends its own device timestamp
and the backend stores it as `device_timestamp` while stamping server time
separately (`services/event_store/event_producer.py`). The backend pairs
connect/disconnect events into patrol records (`services/patrol_record/`) and
derives coverage per station level over a rolling 60-minute window
(`TIME_UNTIL_NEXT_NEEDED_PATROL = 60 min`, `coverage_window.py`) from the
event store (ADR-0010) — compliance is computed from stored events, never kept
as mutable state.

## Key Design Decisions

| Decision | ADR | Summary |
|----------|-----|---------|
| Positioning Interface | [ADR-0004](adr/0004-positioning-interface-contract.md) | Areas defined by beacons; phone is source of truth for event time |
| Database | [ADR-0007](adr/0007-database-decision.md) | PostgreSQL for relational + JSONB flexibility |
| Event Store | [ADR-0008](adr/0008-append-only-event-store-decision.md) | Append-only event store, no update/delete paths |
| Hash chain | [ADR-0014](adr/0014-hash-chained-event-store.md) | Tamper-evident chaining over the event store |
| Real-time Updates | [ADR-0011](adr/00011-server-sent-events.md) | SSE for one-way server→client push |
| Train Manning Stream | [ADR-0012](adr/0012-train-manning-stream.md) | Trains on their own SSE stream; stations stream shared with Android |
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
`contracts/`. The contracts are **contract-first documentation**: the
`schema.json` files are maintained by hand as the interface definition of
record (with per-version `CHANGELOG.md`), and no code is generated from them —
both clients and the API hand-write their models against the schemas. FastAPI
also exposes an auto-generated `/openapi.json` derived from the code; it is
used by tests, not as the contract of record.

```
contracts/api/
├── v1/                          # Initial versions (legacy, no routers mounted)
│   ├── positioning-interface/   # Observation events (simulator)
│   └── positioning-ingestion/   # Connection events from Android
└── v2/                          # Current versions
    ├── positioning-interface/   # Dashboard + trains SSE streams, config, at-risk count
    ├── positioning-ingestion/   # Patrol session + connection events
    ├── positioning-adjustment/  # Manual adjustments (draft)
    ├── patrol-record/           # Patrol record status
    ├── report/                  # Compliance report
    └── health/                  # Health check endpoints
```

See [Contracts Guide](development/contracts.md) for versioning rules.
