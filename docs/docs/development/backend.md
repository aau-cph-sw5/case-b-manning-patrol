# Backend API

Backend service for the Manning/Patrol compliance system (Python / FastAPI /
SQLModel / PostgreSQL).

**Location:** `services/api/`

Setup, tool versions, commands, project structure, the database/migration
workflow and production deployment live in the local
[`services/api/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/services/api/README.md)
— they are intentionally not duplicated here.

## API versioning

All routers are mounted under `/api/v2` (`src/main.py`).

| Version | Status |
|---------|--------|
| v1 | Legacy — contracts only in `contracts/api/v1/`, no routers mounted |
| v2 | Current — connection, patrol session, adjustment, dashboard + trains SSE streams, config, at-risk count, patrol record, health |

See the [Contracts Guide](contracts.md) for the versioning strategy and
[Architecture](../architecture.md) for how events flow through the service
(ingestion → append-only hash-chained event store → coverage/train-manning
recompute → SSE broadcast).
