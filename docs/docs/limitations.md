# Known Limitations

What the system does **not** do yet, or does only in simulation. Each item names
the evidence in the code so the list can be re-checked as the system grows.

## Beacon scanning is simulated, not real

The steward app has **no real BLE scanner implementation**. Only
`MockBeaconScanner` exists (`apps/android/src/services/beacon/MockBeaconScanner.ts`),
which replays fixture beacon events. Everything that produces beacon events
implements the `BeaconScanner` interface
(`apps/android/src/types/BeaconScanner.ts`); a real BLE scanner is meant to be
added behind that same interface, but it needs a development build on a physical
device (Expo Go and the emulator have no Bluetooth), so it has not landed.

See [Android App](development/android.md#beacon-scanning) for how the
interface is wired.

## Train beacons exist only in the contract

Every station area has a physical beacon, but **trains do not have a working
beacon feed yet** — train manning is derived from steward check-ins on trains,
and the train beacon is only described in the contract
(`contracts/api/v2/positioning-interface/`). See the
[glossary](glossary.md) entry for *Train*.

## Beacon-loss rule is decided, not built

A beacon counts as lost after 10 s of silence — decided in
[ADR-0006](adr/0006-tolerated-gap-decision.md) but **not implemented** yet
(glossary rule 12).

## Adjustments are stored but not read

Corrections are appended to the event store as adjustment rows
(`services/api/src/services/event_producer.py`), but **coverage computation does
not read adjustments yet** (glossary rule 9). Additionally, the draft contract
allows an adjustment to point at another adjustment, while the code only accepts
an event as the target.

## Authentication is a placeholder

The web dashboard and Android app send `VITE_ROLE` / a bare role claim as the
bearer token (`apps/web/src/api/auth.ts`). There is **no sign-in and no real
identity provider** — the token only tells the backend which role the client
acts as. Role-based access control on the backend
(`services/api/src/authorization/`) checks permissions against that claim.

## Synthetic data only

The whole semester runs on **synthetic steward identities**; no personal data is
transferred, and nothing supplied by Metro is ever committed — this repository is
public (see [CONTRIBUTING.md](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/CONTRIBUTING.md)).
