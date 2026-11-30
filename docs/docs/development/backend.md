# Backend API

Python 3.13 / FastAPI backend service for the Manning/Patrol compliance system.

**Location:** `services/api/`

## Prerequisites

- Python 3.13
- [uv](https://github.com/astral-sh/uv) (Astral package manager)
- Docker (for local PostgreSQL)

## Running Locally

```bash
cd services/api
uv sync                          # install dependencies
docker compose up -d             # start PostgreSQL (port 5432)
cp .env-example .env             # set DATABASE_URL
uv run alembic upgrade head      # apply migrations
uv run dev                       # start with auto-reload on :8000
```

The `.env` file should contain:
```
DATABASE_URL=postgresql+asyncpg://metro:admin@localhost:5432/metro
```

## Development Commands

| Command | Description |
|---------|-------------|
| `uv run check` | Full CI check: sync, lint, typecheck, format, tests |
| `uv run lint` | Lint + type check only |
| `uv run ruff check src/` | Lint only |
| `uv run ty check src/` | Type check only |
| `uv run ruff format .` | Fix formatting |
| `uv run pytest` | Run tests |

## Project Structure

```
services/api/
├── alembic/                     # Database migrations
│   ├── env.py                   # Reads DATABASE_URL and SQLModel metadata
│   └── versions/                # Migration scripts
├── src/
│   ├── main.py                  # FastAPI app definition (mounts /api/v2 routers)
│   ├── api/v2/
│   │   ├── routers/             # connection, patrol_session, dashboard_stream,
│   │   │                        # trains_stream, config, at_risk_tracker,
│   │   │                        # adjustment, patrol_record, health
│   │   └── schemas/             # Pydantic request/response models per contract
│   ├── authorization/           # Role-based access control
│   ├── security/                # Current-user resolution
│   ├── db/                      # Models + repositories (event store, config, ...)
│   ├── domain/                  # Domain logic (coverage, events, shift, train manning)
│   ├── services/                # station_coverage, train_manning, event_store,
│   │                            # hash_chain, compliance, config, patrol_record, shared
│   ├── scripts/                 # CLI entry points (check, lint, reset-db, ...)
│   └── data/                    # Reference data (stations, shifts, trains)
├── tests/                       # pytest tests (synthetic fixtures)
├── docker-compose.yml           # Local PostgreSQL
├── pyproject.toml               # Dependencies, tool config, CLI scripts
└── uv.lock                      # Locked dependency versions
```

## Database

The backend uses **PostgreSQL** through SQLModel and the async `asyncpg` driver.

- **Migrations:** Alembic manages the schema. Always apply migrations before starting the server:
  ```bash
  uv run alembic upgrade head
  ```

- **Creating a migration** after changing a model:
  ```bash
  uv run alembic revision --autogenerate -m "describe the change"
  uv run alembic upgrade head
  uv run alembic check         # verify models and migrations agree
  ```

- **Resetting:** Drop all tables and re-apply migrations:
  ```bash
  uv run reset-db
  ```

!!! warning "Migration gotcha"
    `create_all` runs on server startup. If you start the server before applying
    migrations, tables are created without Alembic's version record and
    `alembic upgrade head` will fail with "table already exists".

## API Versions

All routers are mounted under `/api/v2` (`src/main.py`). The v1 contracts remain
in `contracts/api/v1/` for reference, but no v1 endpoints are served anymore.

| Version | Endpoints | Status |
|---------|-----------|--------|
| v1 | — (contracts only, no routers mounted) | Legacy |
| v2 | Dashboard + trains SSE streams, connection, patrol session, patrol record, config, at-risk, adjustment, health | Current |

See [Contracts Guide](contracts.md) for the versioning strategy.

## Production Deployment

```bash
uv sync --locked                 # install locked dependencies
export DATABASE_URL=...          # set as environment variable (not .env)
uv run alembic upgrade head      # apply migrations
uv run uvicorn src.main:app --host 0.0.0.0 --port 8000
```

Put a reverse proxy or process supervisor in front of the server.
