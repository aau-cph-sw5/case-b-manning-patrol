# Contributing

Repo-specific guidelines for working on the manning/patrol compliance system.
The contribution **process** (onboarding, sprints, ceremonies, PR process, data
handling, AI-use policy) is shared across all four semester products and lives in
the documentation hub — read it first:

**[semester-docs CONTRIBUTING](https://github.com/aau-cph-sw5/semester-docs/blob/main/CONTRIBUTING.md)**

- [Onboarding, the first week](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/01-onboarding.md)
- [Ways of working, sprints and ceremonies](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/02-ways-of-working.md)
- [Pull request process](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/03-pull-request-process.md)
- [Handling Metro Service material](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/10-data-handling.md)
- [Using AI assistants](https://github.com/aau-cph-sw5/semester-docs/blob/main/docs/11-ai-use.md)

Nothing Metro Service supplied is ever committed to this repository. It is public.

## Repository layout

| Directory | What it is |
|-----------|------------|
| `apps/web/` | Control-room dashboard (Vite + React 19 + TypeScript) |
| `apps/android/` | Steward app (Expo SDK 58 / React Native) |
| `services/api/` | Backend (Python 3.13 / FastAPI / PostgreSQL, managed with `uv`) |
| `contracts/` | Published, versioned OpenAPI interfaces other teams build against |
| `docs/` | This project's MkDocs site; ADRs in `docs/docs/adr/` |

## Toolchain and checks

Use the real toolchain — never improvise a substitute that runs locally but not
in CI. The backend needs `uv` (install: `curl -LsSf https://astral.sh/uv/install.sh | sh`),
the frontends need `npm`. Details and commands per component:

- [Development setup](docs/docs/development/setup.md)
- [Backend](docs/docs/development/backend.md) — `uv run check` is the full CI check
- [Web dashboard](docs/docs/development/web.md) — `npm run build` includes the type check
- [Android app](docs/docs/development/android.md)
- [Contracts](docs/docs/development/contracts.md)
- [Documentation site](docs/docs/development/setup.md#4-documentation-this-site) — `cd docs && uv run mkdocs serve`

Run the relevant component's full check command before pushing. Green lint is
not green tests.

## Working rules in this repo

- **Never commit:** virtual environments, caches (`__pycache__`, `.pytest_cache`,
  `.ruff_cache`), `requirements.txt`, secrets, or anything Metro supplied.
- **Style:** Python follows ruff (line length 88, double quotes, trailing commas —
  `uv run ruff format`); TypeScript follows the TSDoc conventions described in
  [AGENTS.md](AGENTS.md#frontend-doc-comments-tsdoc). Match the surrounding code.
- **Docs in the same PR:** if a change alters a command, interface, or structure
  that a README, doc page, or ADR describes, update that documentation in the same
  PR. Contracts in `contracts/` are published and versioned — add a new version,
  never edit a released one in place. ADRs are immutable — supersede, don't edit.
- **Branches:** `main` is protected (demonstrated work only); `dev` is the shared
  integration branch and the target of every PR; one branch per backlog item,
  named after it (e.g. `MET-B-012-TASK-002`). Never push to `main` or force-push
  shared branches.
- **Commits:** short imperative summary, body explaining why; scope commits to
  the task's files.
- **Tests:** add or update tests for behavior you change; synthetic test data
  lives with the tests.
