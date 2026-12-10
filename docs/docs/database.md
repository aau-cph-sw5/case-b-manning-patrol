# Database

The backend stores everything in one PostgreSQL database
([ADR-0007](adr/0007-database-decision.md)). The tables are defined as SQLModel
classes in `services/api/src/db/models/` and created by the Alembic migrations
in `services/api/alembic/versions/`. Those files are the source of truth; this
page is a picture of them.

## Entity-relationship diagram

**Solid lines** are foreign keys the database enforces. **Dashed lines** are
links the code relies on, but the database does not enforce (see
[Logical links](#logical-links) below).

```mermaid
erDiagram
    %% Reference data
    station {
        varchar id PK
        varchar name
    }
    line {
        varchar id PK
        varchar name
    }
    station_line {
        varchar station_id PK, FK
        varchar line_id PK, FK
    }
    train {
        uuid train_id PK
        varchar slug
        uuid beacon_id UK
    }
    train_line {
        uuid train_id PK, FK
        varchar line_id PK, FK
    }
    patrol_area {
        uuid beacon_id PK
        varchar station_id FK "null for unassigned areas"
        varchar area_id
        varchar area_kind "concourse | platform"
    }
    android_device {
        uuid android_id PK
        varchar label
    }
    config {
        int id PK "single row"
        int at_risk_threshold_minutes "default 10"
    }

    %% Steward events
    steward_shift_identity {
        uuid steward_ref PK
        uuid android_id "null once anonymized"
        timestamp shift_start
        timestamp anonymized_at
    }
    event {
        uuid event_id PK
        varchar event_type "connect | disconnect | shift_start | shift_stop"
        uuid steward_ref FK
        uuid beacon_id "null for shift_start / shift_stop"
        timestamp device_timestamp
        timestamp server_timestamp
        varchar source
    }

    %% Supervisor adjustments
    adjustment {
        uuid adjustment_id PK
        uuid target_event_id
        timestamp server_timestamp
        varchar source
        varchar corrected_fact_type
        uuid corrected_beacon_id
        timestamp corrected_occured_at
    }
    adjustment_author {
        uuid adjustment_id PK, FK
        uuid android_id "null once anonymized"
        varchar reason
        varchar author
        timestamp server_timestamp
        varchar source
        timestamp anonymized_at
    }

    %% Integrity and retention
    integrity_chain_link {
        int seq PK
        varchar chain "events | adjustments"
        uuid record_id
        varchar(64) prev_hash
        varchar(64) content_hash
        varchar(64) head_hash
        timestamp server_timestamp
    }
    expired_record {
        uuid expired_id PK
        varchar target "steward_shift_identity | adjustment_author"
        uuid record_id
        timestamp server_timestamp
        varchar source
    }

    %% Compliance logs
    overdue_log {
        varchar entry_id PK
        varchar entry_type "DETECTED | CLEARED"
        varchar station_id
        varchar area_id
        varchar area_kind
        timestamp overdue_at
        timestamp detected_at
        timestamp last_covered_at
        timestamp cleared_at
        varchar source
    }
    at_risk_log {
        varchar entry_id PK
        varchar station_id
        varchar area_id
        varchar area_kind
        timestamp at_risk_at
        timestamp overdue_at
        timestamp detected_at
        timestamp shift_start
        varchar source
    }

    %% Enforced foreign keys
    station ||--o{ station_line : "served by"
    line ||--o{ station_line : serves
    train ||--o{ train_line : "runs on"
    line ||--o{ train_line : has
    station |o--o{ patrol_area : contains
    steward_shift_identity ||--o{ event : sends
    adjustment ||--o| adjustment_author : "authored by"

    %% Logical links, not enforced by the database
    android_device ||..o{ steward_shift_identity : android_id
    patrol_area |o..o{ event : beacon_id
    train |o..o{ event : beacon_id
    event |o..o{ adjustment : target_event_id
    event ||..o| integrity_chain_link : "chain = events"
    adjustment ||..o| integrity_chain_link : "chain = adjustments"
    steward_shift_identity ||..o| expired_record : "target = steward_shift_identity"
    adjustment_author ||..o| expired_record : "target = adjustment_author"
```

## Table groups

| Group | Tables | Notes |
|-------|--------|-------|
| Reference data | `station`, `line`, `station_line`, `train`, `train_line`, `patrol_area`, `android_device` | Seeded on app start (see `src/db/ingest.py`). A device must be in `android_device` or its events are rejected. |
| Settings | `config` | One row holding system settings. |
| Steward events | `steward_shift_identity`, `event` | Append-only ([ADR-0008](adr/0008-append-only-event-store-decision.md)). Events point to a per-shift `steward_ref` instead of storing `android_id`, so the person is only stored in `steward_shift_identity`. |
| Supervisor adjustments | `adjustment`, `adjustment_author` | An adjustment corrects an event without changing it. The author is kept in a separate table so it can be anonymized without touching the adjustment. |
| Integrity and retention | `integrity_chain_link`, `expired_record` | Hash chain over events and adjustments ([ADR-0014](adr/0014-hash-chained-event-store.md)); log of records anonymized under the retention policy ([ADR-0017](adr/0017-data-retention-compliance.md)). |
| Compliance logs | `overdue_log`, `at_risk_log` | Append-only logs of overdue and at-risk patrol areas. `entry_id` is derived from the episode, so the same episode is never logged twice. |

## Logical links

Some columns point at other rows without a foreign key constraint:

- **`integrity_chain_link.record_id`** points into `event` or `adjustment`,
  depending on `chain`.
- **`expired_record.record_id`** points into `steward_shift_identity` or
  `adjustment_author`, depending on `target`.
- **`event.beacon_id`** and `adjustment.corrected_beacon_id` identify either a
  patrol area (`patrol_area.beacon_id`) or a train (`train.beacon_id`).
- **`adjustment.target_event_id`** is the event being corrected.
- **`steward_shift_identity.android_id`** is a registered device; the event
  producer checks it against `android_device` before storing an event.
- **`overdue_log` / `at_risk_log`** copy `station_id`, `area_id` and
  `area_kind` from the patrol area at the time of logging. `station_id` is
  null for unassigned areas.

## Constraints not shown in the diagram

- `steward_shift_identity` has a unique constraint on
  (`android_id`, `shift_start`): one identity per steward per shift.
- `integrity_chain_link.chain` is indexed.
- `integrity_chain_link.seq` is a global autoincrement counter, so links in
  one chain have increasing but non-consecutive values.
