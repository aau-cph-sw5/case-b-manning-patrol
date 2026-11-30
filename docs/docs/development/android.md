# Android App

Steward-facing Android app built with Expo SDK 58, React Native, and strict TypeScript.

**Location:** `apps/android/`

## Prerequisites

- Node.js 22 or 24 (CI runs both)
- npm >= 11.4.2
- Expo Go app (for quick testing) or Android emulator

## Running Locally

```bash
cd apps/android
npm install
EXPO_PUBLIC_API_URL=http://<your-lan-ip>:8000 npx expo start
```

From the Expo developer menu, open the app in:
- **Expo Go** (quickest, no build needed — but no Bluetooth, so only the mock scanner works)
- **Android emulator** (same limitation)
- **Development build** on a physical device (required for real BLE beacon scanning)

## Commands

| Command | Description |
|---------|-------------|
| `npm run start` | `expo start` |
| `npm run android` | `expo start --android` (emulator) |
| `npm run lint` | `expo lint` |
| `npx tsc --noEmit` | TypeScript type check |
| `npm test` | Vitest tests |

## Project Structure

```
apps/android/src/
├── app/                         # expo-router file-based routes
│   ├── _layout.tsx
│   └── (tabs)/                  # tab screens (index, dataTransparency)
├── api/                         # REST/SSE clients (postConnectionEvent, stationEventStream, ...)
├── components/                  # UI building blocks
├── data/  fixtures/             # Reference data + synthetic fixtures
├── hooks/                       # Connect side effects to state
├── services/                    # External world: services/beacon/ (scanner), ...
├── state/                       # Pure reducers
├── types/                       # Domain types, incl. the BeaconScanner interface
└── utils/
```

## Beacon Scanning

Beacon connect/disconnect events are shaped as `ConnectionEvent` from the
`contracts/api/v2/positioning-ingestion` contract and posted to
`POST /api/v2/connection/connect` / `disconnect`
(`src/api/postConnectionEvent.ts`).

Everything that produces these events implements the `BeaconScanner` interface
(`src/types/BeaconScanner.ts`); `src/services/beacon/CreateBeaconScanner.ts`
picks the implementation.

- **MockBeaconScanner** (`src/services/beacon/MockBeaconScanner.ts`) — replays a
  deterministic fixture timeline. This is the **only implementation today**: no
  real BLE scanning has landed yet, because it needs a development build on a
  physical device. See [Known Limitations](../limitations.md#beacon-scanning-is-simulated-not-real).

## Conventions

- **Hooks take side effects as parameters** — `usePatrolSession` receives the
  start/stop requests, `useBeaconScanner` receives the scanner. Swap the
  implementation, not the hook.
- **Reducers are pure** — no requests, timers, or other side effects inside.
- **The phone is the source of truth for event time** (see
  [ADR-0004](../adr/0004-positioning-interface-contract.md)).

See also `apps/android/AGENTS.md` for app-specific agent instructions.

## Expo Version

!!! info "SDK 58"
    Check the [versioned Expo docs](https://docs.expo.dev/versions/v58.0.0/)
    before writing Expo-specific code. APIs change between versions.
