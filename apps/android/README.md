# Manning Patrol Android Frontend

This app runs on the steward's Android phone. Metro uses it to check two rules: every
train has a steward on board, and every station gets a patrol visit each hour.

The steward starts and stops a patrol session from the app. While a session runs, the
phone listens for beacon signals at the stations. Each connect and disconnect signal
proves that the steward was present at that place and time. The phone is the source of
truth for the event time. The app sends each signal to the backend API, and the backend
stores the signals in a tamper-proof log. The app also receives the live status of the
stations from the backend over a server-sent event stream, and it shows the steward's
past patrol records from the same API. A separate screen explains what data the app
collects and why.

Real Bluetooth scanning is not ready yet. Until then, a simulator produces the beacon
signals instead. You can pick a random run or a fixed demo route in the `.env` file.

The app is built with Expo SDK 58, React Native and TypeScript. Navigation uses
expo-router, so each file in `src/app/` is a screen.


## Prerequisites
- `Node.js = 22.13+, 24.3+ or 26+` (Expo SDK 58 does not support odd-numbered releases)
- `NPM >= 11.4.1`

## Run for development

1. npm install
1. Create the `.env` file (see `.env.example`)
1. npx expo start


From the Expo developer menu, open the app in Expo Go, on an Android emulator, on the iOS
simulator, or in a development build. Some hardware-dependent features (see Beacon
scanning below) need a development build on a physical device.


## Production build
There is currently no production build setup.

## Commands

```bash
npm run start     # expo start
npm run android    # expo start --android (emulator)
npm run ios        # expo start --ios (simulator)
npm run web        # expo start --web
npm run lint       # expo lint
npx tsc --noEmit   # typecheck, what CI effectively checks (no test suite yet)
```

## Project structure

```
├── .env                  local config, copy from .env.example (never committed)
├── .env.example          the EXPO_PUBLIC_* variables the app reads
├── app.json              Expo app config
├── package.json          scripts and dependencies (npm, lockfile committed)
├── tsconfig.json         strict TypeScript config
├── eslint.config.js      expo lint config
├── vitest.config.ts      test runner config
├── assets/               icons, splash and images bundled with the app
└── src/
    ├── app/              expo-router file-based routes: (tabs)/ screens + root layout
    ├── components/       ui building blocks (cards, slider, toast, ...)
    ├── hooks/            connect side effects to state
    ├── services/         the outside world: API calls, beacon scanning, pending-event sync
    ├── state/            pure reducers
    ├── api/              typed backend calls (fetch, SSE station stream)
    ├── data/             local/static data such as the data-transparency content
    ├── fixtures/         mock beacons, stations and auth for the simulator
    ├── types/            domain types (beacon, connection, patrol session/records, station)
    └── utils/            pure helpers (formatting, grouping, status)
```


## Beacon scanning

The app receives beacon connect/disconnect events shaped as `ConnectionEvent` from
`contracts/positioning-ingestion/v2` (`android_id`, `beacon_id`, `event`, `timestamp`).
Everything that produces these events implements the `BeaconScanner` interface
(`src/services/beacon/scanner.ts`).

Until real BLE scanning lands, `MockBeaconScanner` simulates a steward walking past the
beacon ids from the backend reference data: connect, hold, disconnect, next beacon. It involves
no Bluetooth, so it runs in Expo Go and on the emulator. Real BLE scanning is the same
interface on a development build on a physical device.

The random mock forwards confirmed events to the backend
(`POST /api/v2/connection/connect` and
`/api/v2/connection/disconnect`). Set `EXPO_PUBLIC_BEACON_MODE=fixture`
to replay the deterministic end-to-end timeline. The replay uses the same
beacon IDs as the backend reference data, rebases timestamps to when scanning
starts, and sends events through the normal connection API. It connects every
configured platform and concourse pair at demo start and disconnects them
together after four simulated minutes, only once. It then repeats a
station-by-station patrol route with three simulated minutes at each station
and one simulated minute between stations. The route holds each station for
four simulated minutes so the concourse's 20-second qualification threshold is
met at the default 10x speed. Its default speed is 10x (about 24
seconds for the initial reset); change it with
`EXPO_PUBLIC_FIXTURE_REPLAY_SPEED`. Do not seed the
same timeline into the backend while replaying it, or the database will contain
duplicate logical events.

## Conventions

- Hooks take their side effects as parameters: `usePatrolSession` receives the start/stop
  requests, `useBeaconScanner` receives the scanner. Swap the implementation, not the hook.
- Reducers are pure; no requests, timers or other side effects inside.
- The phone is the source of truth for event time (ADR-0004).
- Check the versioned Expo docs before writing Expo-specific code (see AGENTS.md).
