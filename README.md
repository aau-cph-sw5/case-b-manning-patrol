# Case B. Manning/patrol requirement

*Manning og patruljering, previously STW-lokalisering*  ·  5th Semester, BSc Software Engineering, AAU Copenhagen  ·  Autumn 2026

Teams on this product work full-stack. The `track:` labels say where an item sits in the system, not who may pick it up; the split of this case is back-end heavy, with an Android surface for stewards and a control-room dashboard. See [onboarding, section 6](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/01-onboarding.md).

A compliance-grade system documenting that stewards are present and active during night operation, against a contractual requirement that trains are manned at least 70 percent of their running time and that every station level is patrolled at least once per rolling sixty minutes, with a verifiable real-time and historical record.

> **Renamed by Metro Service in August 2026.** The case was called *Steward Localization*; it is now *Manning/patrol requirement*, and this repository moved from `case-b-steward-localization` to `case-b-manning-patrol`. The old URL redirects, but update your remote if you cloned before the change.

> **New here?** Read the [documentation hub](https://github.com/aau-cph-sw5/semester-docs) first,
> in particular [CONTRIBUTING](https://github.com/aau-cph-sw5/semester-docs/blob/main/CONTRIBUTING.md),
> [onboarding](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/01-onboarding.md) and
> [handling Metro material](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/10-data-handling.md).

> This product runs on synthetic steward identities for the whole semester. No personal data is transferred to AAU, so no Data Processing Agreement sits on the critical path. The ethical and technical content of the case is unaffected.

## The work

24 backlog items across 10 epics, one GitHub issue each. [Board](https://github.com/orgs/aau-cph-sw5/projects) · [Full backlog](https://github.com/aau-cph-sw5/semester-docs/blob/main/backlog/case-b-manning-patrol.md)

**Start with the minimum demonstrable product**, the 9 items proposed for sprints 1 to 3:

- `MET-B-001` Evidence rule decision: is presence asserted by the system or confirmed by the steward?
- `MET-B-002` Positioning interface with a simulator implementation
- `MET-B-003` Station reference dataset with concourse and platform areas
- `MET-B-004` Presence and patrol record capture
- `MET-B-007` Patrol completion rule and hourly coverage computation
- `MET-B-008` Overdue and at-risk station indication
- `MET-B-018` Steward transparency view
- `MET-B-020` Append-only event store for presence and patrol records
- `MET-B-023` Roles, access control and synthetic identity fixtures **(blocked)**

Items marked **(blocked)** are in this set because the product is incomplete without them, not because they can be pulled today: they need an answer from Metro first. The rule in CONTRIBUTING.md stands, and a blocked item that your team needs next is something to raise at the sprint review.


**3 items are blocked** on an answer from Metro Service, down from eight before Metro's August answers. They are not dead: read them, and bring the question to the next sprint review. Filter the issues by `status:blocked` to see them, and by `needs:metro` for everything that still carries a question for Metro.

## Getting it running

Each component installs and runs on its own; there is no root-level install.

Prerequisites: 
- Node = 20 or 22
- Npm >= 11.4.2
- Python >=3.13 with [uv](https://docs.astral.sh/uv/) (backend).

```bash
# backend: Python 3.13 + uv
cd services/api
uv sync
uv run dev          # api on http://localhost:8000, auto-reload
uv run check        # full CI check: lint, types, format, tests

# desktop dashboard: Vite + React
cd apps/web
npm install
npm run dev         # vite dev server
npm run build       # tsc + production build
npm run lint        # oxlint

# android app: Expo / React Native
cd apps/android
npm install
EXPO_PUBLIC_API_URL=http://<your-lan-ip>:8000 npx expo start   # app posts events to the api
npx tsc --noEmit    # typecheck
npm test            # vitest
npm run lint        # expo lint
```

Component-specific notes (simulator, ports, tooling) live in each component's README.

## Layout

```
apps/          deployable frontends: web (dashboard), android (steward app)
services/      deployable services: api (Python/FastAPI backend)
contracts/     published interfaces other teams build against, versioned
docs/          MkDocs documentation site; ADRs in docs/docs/adr/
```

Test data is synthetic and lives with the tests. Never anything Metro supplied.

## Branches

This project uses GitFlow:

- `main` contains stable releases.
- `develop` is the shared integration branch for ongoing development.
- Use `feature/*` for new features, `bugfix/*` for fixes to the development version, `release/*` to prepare releases, and `hotfix/*` for urgent fixes to released versions.
- Merge features and bug fixes into `develop`; merge releases and hotfixes into both `main` and `develop` to keep them synchronized.

See [ADR-0003](docs/docs/adr/0003-branching-strategy.md) for the decision and [CONTRIBUTING.md](CONTRIBUTING.md) for the working rules.

## AI assistants

Mistral Vibe is the AI assistant officially used by the team. Some team members have also used Claude Code. These tools have supported code generation, troubleshooting, and refactoring.

## Licence

MIT, per Section 7 of the AAU and Metro Service collaboration framework.

## Handover Note

### What works

- The backend computes train-manning percentages and station coverage. The
  coverage calculation is protected by a characterisation fixture and snapshot
  in [the coverage tests](services/api/tests/unit-tests/coverage/characterisation/README.md).
- The steward Android app and control-room dashboard support the current
  development/demo workflows. Beacon events can be generated with the Android
  simulator; this is not real-world BLE operation (see
  [Android development notes](docs/docs/development/android.md)).
- Events and adjustments are stored in an append-only, hash-chained event store.
  The chain provides tamper evidence, not proof that the data is true or
  protection against a privileged database user rewriting the chain; see
  [ADR-0014](docs/docs/adr/0014-hash-chained-event-store.md).

### Known gaps and limitations

- Beacon scanning is simulated: there is no real BLE scanner. Train manning
  currently relies on simulated/steward check-in events rather than a live train
  beacon feed. The decided 10-second beacon-loss rule is also not implemented.
- There is no production build setup for Android.
- Authentication is a placeholder, not a real sign-in or IAM integration.
  Permission checks exist, but a client-supplied role claim does not prove a
  user's identity. Only synthetic identities are used.
- The dashboard currently lacks adjustment-event creation. The Android app has
  automatic urgency sorting, but no user-selectable station-sorting options.
- Security work is incomplete. [MET-B-029](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/288)
  remains open. Its follow-up issues track HTTPS ([#293](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/293)),
  audit logging ([#294](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/294)),
  rate and request-size limits ([#297](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/297)),
  and IAM requirements ([#298](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/298)).
  Coordinate infrastructure-dependent work with Metro Service; IAM-dependent
  controls need an IAM provider decision.


### Cut and deferred scope

- No items have been confirmed as permanently cut. Do not treat unfinished work
  below as a deliberate cut; confirm any scope cuts and their reasons with the
  outgoing team and record them here.
- Real BLE scanning, production Android builds, and IAM integration are deferred
  dependencies/capabilities, not confirmed scope cuts. The scanner needs a
  physical-device development build; identity integration needs Metro Service
  to select an IAM provider.

### Synthetic-to-real identity transition

Before using real identities, the next team must coordinate with Metro Service
on its IAM provider and complete the security requirements in
[MET-B-029](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/288),
including [the IAM requirements issue](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/298).
Replace the client-supplied role token with verified IAM tokens, map verified
identities to the system's permission model, and review data protection,
authorization, audit logging, and retention. Keep development and test data
synthetic. See [ADR-0016](docs/docs/adr/0016-permission-based-access-control.md.md)
and [ADR-0017](docs/docs/adr/0017-data-retention-compliance.md).

### What the next team should do first

1. Run the backend check and Android/web tests, then run the documented simulator
   workflow to establish a working baseline. Confirm the coverage snapshot still
   passes before changing coverage behavior.
2. Resolve the stale adjustment limitation documentation and verify whether the
   dashboard adjustment-creation gap has a backlog item.
3. Complete the remaining MET-B-029 security work, coordinating with Metro
   Service where infrastructure or IAM decisions are required.
4. Implement the missing Supervisor, Operations Administrator, and IT
   Administrator views according to
   [MET-B-030](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/362).
   Follow its permission boundaries: supervisors see only their assigned line
   group and current shift; Operations Administrators can access all lines and
   historical records; IT Administrators manage reference data without access
   to presence or coverage data.
5. Improve codebase consistency under
   [MET-B-031](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/363).
   Existing related refactoring items include [refactoring the backend lifespan](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/338)
   and [removing duplicate code](https://github.com/aau-cph-sw5/case-b-manning-patrol/issues/318).
   Refine scope and acceptance criteria, preserve behavior with tests, and run
   the required component checks before and after refactoring.
6. Add backlog items for user-selectable station sorting and dashboard adjustment
   creation if they are still required; distinguish these from completed
   automatic urgency sorting and adjustment calculations.

Open work should be tracked in the backlog. MET-B-030 and MET-B-031 are the
current PBIs for missing role views and codebase consistency, respectively.
