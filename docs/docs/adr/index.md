# Architecture Decision Records

ADRs document significant architectural decisions, their context, consequences,
and alternatives considered. They are **immutable** — when a decision changes,
a new ADR is created that supersedes the old one.

See [ADR-0001](0001-record-architectural-decision.md) for the ADR format and
numbering scheme.

## Index

| ADR | Title | Status | Date | Related Items |
|-----|-------|--------|------|---------------|
| [0001](0001-record-architectural-decision.md) | Record architectural decisions | Accepted | 2026-09-18 | — |
| [0002](0002-evidence-rule-decision.md) | Evidence rule decision | Accepted | 2026-09-18 | MET-B-001, 004, 005, 007, 014, 024 |
| [0003](0003-branching-strategy.md) | Branching strategy | Accepted | 2026-09-21 | — |
| [0004](0004-positioning-interface-contract.md) | Positioning interface contract | Accepted | 2026-09-23 | B-002 |
| [0005](0005-hosting-platform.md) | Hosting platform (Ucloud) | Accepted | 2026-09-23 | MET-B-004, 005, 012, 013, 020, 021, 023, 025 |
| [0006](0006-tolerated-gap-decision.md) | Tolerated gap decision | Accepted | 2026-10-05 | MET-B-004 |
| [0007](0007-database-decision.md) | PostgreSQL as database | Accepted | 2026-10-07 | MET-B-004, 013, 018–021, 023, 024 |
| [0008](0008-append-only-event-store-decision.md) | Append-only event store | Accepted | 2026-10-09 | MET-B-020 |
| [0009](0009-late-arriving-report-rule.md) | Late-arriving report rule | Accepted | 2026-10-16 | MET-B-006 |
| [0010](0010-patrol-completion.md) | Patrol completion | Accepted | 2026-10-16 | MET-B-007, 008, 009, 012–015, 024 |
| [0011](00011-server-sent-events.md) | Server-sent events for live updates | Superseded by [0012](0012-train-manning-stream.md) | 2026-10-19 | MET-B-007–009, 012–015, 024 |
| [0012](0012-train-manning-stream.md) | Train manning on its own SSE stream | Accepted | 2026-11-05 | MET-B-011, 012 |
| [0013](0013-presence-and-shared-coverage-access.md) | Separate individual presence access from shared patrol coverage | Accepted | 2026-11-10 | MET-B-020, 022, 023 |
| [0014](0014-hash-chained-event-store.md) | Hash-chained event store | Accepted | 2026-11-17 | MET-B-021, 022 |
| [0015](0015-shift-boundery-decision.md) | Shift boundary (current vs historical) | Accepted | 2026-11-17 | MET-B-023, 010, 020 |
| [0016](0016-permission-based-access-control.md) | Permission-based access control | Accepted | 2026-11-20 | MET-B-023, 010, 020 |
| [0017](0017-data-retention-compliance.md) | Data Retention Compliance | Accepted | 2026-12-09 | MET-B-019 |

## Status Legend

- **Proposed** — decision is suggested, not yet ratified
- **Accepted** — decision is ratified and in effect
- **Superseded** — replaced by a newer ADR (link in the ADR itself)

## Creating a New ADR

1. Copy the next sequential number (e.g., `0012-my-decision.md`)
2. Follow the structure defined in [ADR-0001](0001-record-architectural-decision.md):
   - Status, Date, Deciders, Related backlog items
   - Context — what is the issue?
   - Decision — what was decided?
   - Consequences — positive and negative impacts
   - Alternatives considered — what else was evaluated?
   - Notes — open questions, references
3. Only the **Status** field may be changed after creation
4. Add the new ADR to the navigation in `docs/mkdocs.yml`
