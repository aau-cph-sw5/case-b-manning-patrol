# Web Dashboard

Control-room dashboard built with Vite + React 19 + TypeScript.

**Location:** `apps/web/`

## Prerequisites

- Node.js 22 or 24 (CI runs both)
- npm >= 11.4.2

## Running Locally

```bash
cd apps/web
npm install
npm run dev                      # Vite dev server
```

## Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) + production build |
| `npm run lint` | Run oxlint |
| `npm test` | Run vitest tests |
| `npm run coverage` | Vitest with v8 coverage (fails below 80%) |

## Project Structure

```
apps/web/src/
├── App.tsx                      # Root component (path-based routing)
├── main.tsx                     # Entry point
├── settings.ts                  # Page-level module state (at-risk threshold)
├── components/                  # UI building blocks (Dashboard, StationCard, TrainCard, ...)
├── hooks/                       # React hooks (useDashboardStream, useTrainStream, useNow)
├── api/                         # API client layer (SSE streams + REST, authFetch)
├── utils/                       # Utility functions (TimeColor, lineGroup, ...)
└── assets/                      # Static assets
```

The Vite dev server proxies `/api` to `http://localhost:8000` (see
`vite.config.ts`), so REST calls work without CORS setup; the SSE streams use
`VITE_API_URL` (default `http://localhost:8000`).

## Key Technologies

- **React 19** with React Compiler enabled — do not add manual memoization
- **Vite** for dev server and build
- **TypeScript** strict mode — type check runs in `npm run build`
- **Oxlint** for linting
- **Vitest** for testing with v8 coverage

## Backend Connection

The dashboard connects to the backend API for:
- Real-time station status via **SSE** `GET /api/v2/dashboard/stream`
- Real-time train manning via **SSE** `GET /api/v2/trains/stream`
- At-risk threshold and episode counts via REST (`/api/v2/config/...`, `/api/v2/...`)

Set the API URL with `VITE_API_URL` (defaults to `http://localhost:8000`);
REST calls use the relative `/api` path and rely on the Vite dev proxy.

## Development Notes

- The type check lives in `npm run build` (`tsc -b`). Never bypass it with
  `vite build` alone.
- React Compiler is enabled — avoid manual `useMemo`/`useCallback` unless
  profiling shows a real need.
- Coverage threshold is 80% — `npm run coverage` fails below that.
