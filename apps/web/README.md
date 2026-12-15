# Manning/Patrol Desktop Dashboard

> Control-room dashboard for the Manning/Patrol requirement system (Case B)

This is the **desktop web dashboard** component of the Manning/Patrol requirement system. It provides a real-time control-room interface for monitoring steward presence, patrol completion, and station coverage status across the Metro network.

## Overview

The dashboard is built with:
- **React** 
- **TypeScript** 
- **Vite** 
- **Oxlint** for linting
- **Vitest** for testing

**Look in package.json for further details on versioning**


The dashboard consumes data from the backend and displays:
- Real-time steward presence and activity status
- Patrol completion status per station
- Overdue and at-risk station indications
- Historical coverage records

## Prerequisites

- Node.js = 20 || 22
- npm >= 11.4.2

## Getting Started

### Installation

```bash
cd ../apps/web
npm install
```

### Development

Start the Vite development server:

```bash
npm run dev
```

The app will be available at `http://localhost:5173` (or next available port).

**Note:** The development server automatically proxies `/api` requests to `http://localhost:8000`. Make sure the Backend is running on port 8000 before starting the dashboard.



### Configuration

To connect to a different API endpoint, modify the proxy configuration in `vite.config.ts`:

```typescript
server: {
  proxy: {
    '/api': 'http://your-api-url:port',
  },
}
```


Every request and stream sends `Authorization: Bearer <role>`. Until real
sign-in exists, the role comes from `VITE_ROLE` in `apps/web/.env` (see
`.env.example`) and defaults to `controlRoomOperator`.

### Compliance report

Set `VITE_ROLE=operations_administrator` to show **Compliance rapport** in the
dashboard and shift summary toolbars. The link opens `/compliance-report`.
The page checks the configured role, and the API requires `historical_data`
on each request.

Select the shift's Copenhagen start date and choose **Hent rapport** to load
the overview from `GET /api/v2/report_data` without `known_at`. Use **Hent igen**
to include late events and corrections. The page shows the shift boundaries in
Danish local time and flags partial reports when `as_of` precedes the shift
end. The train table shows staffed and running time by train, grouped by line.
The station table shows coverage per patrol area at the evaluation time. See the
[Report API contract](../../contracts/api/v2/report/README.md).

After loading a report, select **Udskriv / gem som PDF** and choose the
numbered sections to include. All sections are selected initially. Choose
**Fortsæt til udskrift** to print or save as PDF in the browser. The A4
layout keeps the original section numbers and hides navigation and controls.
If the period section is omitted, the export still identifies the shift and evaluation time.

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite development server with hot reload |
| `npm run build` | Type-check and create production build in html package |
| `npm run preview` | Preview production build locally |
| `npm run lint` | Run Oxlint on the codebase |
| `npm run test` | Run unit tests with Vitest |
| `npm run coverage` | Run tests with coverage report |

## Project Structure

```
apps/web/
├── src/
│   ├── App.tsx           # Root component
│   ├── Home.tsx          # Main dashboard view
│   ├── main.tsx          # Application entry point
│   ├── settings.ts       # Configuration (at-risk-threshold)
│   ├── api/              # API client and hooks
│   ├── components/       # Reusable UI components
│   ├── hooks/            # Custom React hooks
│   └── utils/            # Utility functions
├── vite.config.ts        # Vite configuration
├── tsconfig.app.json     # TypeScript config for app
├── tsconfig.json         # Base TypeScript config
├── .oxlintrc.json        # Oxlint configuration
└── package.json
```

## API Integration

The dashboard communicates with the backend API via REST endpoints. API client configuration is centralized in `src/settings.ts`.

By default, the development proxy routes `/api` requests to `http://localhost:8000`, which is the default port for the backend

## Testing

Tests are written with Vitest and React Testing Library. Coverage thresholds are enforced at 80% for:
- Lines
- Functions
- Branches
- Statements

Run tests:
```bash
npm run test
```

Run tests with coverage:
```bash
npm run coverage
```

## Linting

The project uses Oxlint for linting with the following plugins:
- React
- TypeScript
- Oxc

Run the linter:
```bash
npm run lint
```

## Type Checking

TypeScript is configured with strict settings. The build script (`npm run build`) runs type checking before creating the production bundle.

## React Compiler

This project uses the [React Compiler](https://react.dev/learn/react-compiler) (enabled via Babel preset) to automatically optimize React re-renders. This may impact Vite dev and build performance slightly.



## Repository Context

This component is part of **Case B. Manning/patrol requirement** (formerly Steward Localization), a 5th semester project for BSc Software Engineering at AAU Copenhagen, Autumn 2026.

For more information, see the [main README](../../README.md) and the [semester documentation](https://github.com/aau-cph-sw5/semester-docs).

