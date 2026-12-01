# Development Setup

Each component installs and runs independently — there is no root-level install.

## Components

| Component | Location | Setup, tool versions and commands |
|-----------|----------|-----------------------------------|
| Android app | `apps/android/` | [`apps/android/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/apps/android/README.md) |
| Web dashboard | `apps/web/` | [`apps/web/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/apps/web/README.md) |
| Backend API | `services/api/` | [`services/api/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/services/api/README.md) |
| Documentation (this site) | `docs/` | [`docs/README.md`](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/docs/README.md) |

Exact tool versions (Node.js, Python, npm, uv, Docker, …) are listed **only** in
each component's local README and its package files (`package.json`,
`pyproject.toml`, …). They are deliberately not repeated here, so there is a
single place to update them.

## Branching Strategy

- `main` — protected, demonstrated work only
- `dev` — shared integration branch (all PRs target this)
- one branch per backlog item, named after it (e.g. `MET-B-012-TASK-002`)

See [ADR-0003: Branching Strategy](../adr/0003-branching-strategy.md).

## Contributing

Repo-specific guidelines (toolchain, style, branches, commits) live in
[CONTRIBUTING.md](https://github.com/aau-cph-sw5/case-b-manning-patrol/blob/dev/CONTRIBUTING.md).
The contribution process is shared across all semester products and lives in the
[semester documentation hub](https://github.com/aau-cph-sw5/semester-docs).

Key documents:
- [Onboarding](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/01-onboarding.md)
- [Ways of working](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/02-ways-of-working.md)
- [Pull request process](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/03-pull-request-process.md)
- [Handling Metro material](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/10-data-handling.md)
