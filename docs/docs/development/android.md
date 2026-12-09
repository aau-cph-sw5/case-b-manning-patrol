# Android App

Steward-facing Android app (Expo / React Native / TypeScript).

**Location:** `apps/android/`

Setup, tool versions, commands, project structure and the beacon-scanning
walkthrough live in the local
[`apps/android/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/apps/android/README.md)
— they are intentionally not duplicated here.

## What the general docs add

- Beacon scanning is **simulated only**: `MockBeaconScanner` is the only
  implementation behind the `BeaconScanner` interface
  (`src/types/BeaconScanner.ts`); a real BLE scanner is planned behind the same
  interface. See [Known Limitations](../limitations.md) and the
  [event-flow sequence diagrams](../architecture.md#event-flow-sequence-diagrams).
- The phone is the source of truth for event time
  ([ADR-0004](../adr/0004-positioning-interface-contract.md)); the backend pairs
  connect/disconnect events into patrol records (ADR-0010).
- Beacon events are posted to `POST /api/v2/connection/connect|disconnect`
  (`src/api/postConnectionEvent.ts`) per the
  [ingestion contract](contracts.md).

## Conventions

App-specific conventions (hooks take side effects as parameters, pure reducers,
check the versioned Expo docs before Expo-specific code) are in
`apps/android/README.md` and `apps/android/AGENTS.md`.
