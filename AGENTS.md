# AGENTS.md

Instructions for AI coding agents working in this repository. Humans: see
[CONTRIBUTING.md](CONTRIBUTING.md) and the [semester docs](https://github.com/aau-cph-sw5/semester-docs).

## Project

Metro "manning/patrol" compliance system: documents that trains are manned >= 70% of running time and every station level is patrolled hourly.

```
contracts/                        versioned interfaces other teams build against
docs/                             MkDocs site; the ADRs live in docs/docs/adr/
services/api                       Python 3.13 / FastAPI, uv
apps/android                       Expo SDK 58 / React Native steward app
apps/web                           Vite + React 19 + TypeScript dashboard
```

## Global rules

Shared coding and system guidelines for this repository — toolchain, what never
to commit, code style, branching and commit rules — live in
[CONTRIBUTING.md](CONTRIBUTING.md) and apply to agents too. The rules below are
the agent-specific ones:

1. **Use the real toolchain. Never improvise a substitute.** The backend needs
   `uv` — never work around a missing `uv` with pip/venv/`PYTHONPATH=src`; stop
   and have it installed (`curl -LsSf https://astral.sh/uv/install.sh | sh`).
   Same for `npm` on the frontends. A hack that runs locally but not in CI is
   a bug, not a solution.
2. **Verify with the sub-repo's full check command before claiming anything
   works.** `uv run check` fails at the first broken stage; green lint does not
   mean tests ran.
3. **Stay inside your assigned issue.** One backlog item per feature branch.
   Never implement other items "while in there" or delete teammates' code.
4. **Never commit:** virtual environments, caches (`__pycache__`,
   `.pytest_cache`, `.ruff_cache`), `requirements.txt`, secrets, or anything
   Metro supplied. This repository is public.
5. **Update docs in the same branch as the code.** If a change alters a
   command, interface, or structure a README/ADR describes, update it in the
   same PR — never "later". Docs lagging merged code is how drift starts.
6. **Dev servers belong to humans too.** An occupied port is probably a
   human's server: verify against it; never kill processes you did not start.
   Leave dev servers running when your turn ends.

## Backend (services/api)

```bash
uv run check    # CI parity: uv sync --locked, ruff check, ty check,
                # ruff format --check, pytest. Run before pushing.
uv run ruff format .   # fix formatting before check complains
uv run dev      # dev server, localhost:8000
uv run verify-chain    # check every hash chain; exit 1 if broken, 2 if it can't run
```

- Deps via `uv add <pkg>` only; `uv.lock` is committed and CI uses
  `uv sync --locked`, so keep it in sync.
- Tests in `tests/`; test data is synthetic and lives with the tests.
- Lint rules: E, W, F, I, N, UP, B. Modern syntax (py313): `X | None`,
  `dict[...]`, `datetime.UTC`, sorted imports.

### Docstrings and comments (PEP 8 / PEP 257)

Code is read by other groups who did not write it. Follow
[PEP 8](https://peps.python.org/pep-0008/) and its docstring conventions
([PEP 257](https://peps.python.org/pep-0257/)) so a reader understands a
module, class or function from its docstring without reading the body.
`src/services/station_coverage/coverage_clock_tick.py` is the reference example.

- Every module, public class and public function/method gets a docstring.
  Private helpers (`_name`) only need one when their purpose is not obvious.
- Use `"""triple double quotes"""`. One-liners fit on one line, are a
  sentence in imperative mood ("Return ...", not "Returns ..."), and end
  with a period.
- Multi-line: summary line, blank line, then details; closing `"""` on its
  own line.
- Describe behavior and intent the name does not already say: edge cases,
  what `None` means, ordering, side effects (DB writes, commits). Never just
  restate the name ("Health check endpoint.").
- FastAPI route docstrings are published in the OpenAPI docs; write them for
  API consumers.
- Avoid inline `#` comments. Prefer clear names and docstrings; keep a
  comment only for a non-obvious *why* that cannot live in a docstring.
- When changing behavior, update the docstring in the same commit.

## Android frontend (apps/android)

Also read `apps/android/AGENTS.md`. Expo versions move
fast: check the versioned docs (https://docs.expo.dev/versions/v58.0.0/)
before using an API.

```bash
npm install && npm start   # expo start
npm run lint               # expo lint
```

CI runs `npm ci && npm run build --if-present && npm test --if-present` on
Node 22 and 24; adding a `test` script makes CI run it.

## Desktop frontend (apps/web)

```bash
npm install
npm run dev     # vite
npm run build   # tsc -b && vite build — the type check lives here
npm run lint    # oxlint
npm test        # vitest run
npm run coverage   # vitest with v8 coverage, fails below 80%
```

- Do not bypass `tsc -b` with `vite build` alone.
- React Compiler is enabled; do not add manual memoization without checking
  whether the compiler already handles it.

## Frontend doc comments (TSDoc)

Applies to both `apps/android/src` and `apps/web/src`. It is the TypeScript
counterpart of the backend's docstring rules: follow
[TSDoc](https://tsdoc.org/) so a reader understands a module, component, hook
or function from its doc comment without reading the body.
`apps/android/src/api/stationEventStream.ts` is the reference example.

- Every module gets a short file-level comment, first in the file, saying
  what it provides. Every exported function, hook, component, class, type and
  interface gets a doc comment. Non-exported helpers only need one when their
  purpose is not obvious.
- Use `/** ... */` directly above the declaration, never `//`, so editors show
  it on hover.
- One-liners are an imperative sentence ("Return ...", "Connect ...", not
  "Returns ..." or "This hook ..."), starting with a capital letter and ending
  with a period: `/** Return the toast currently on screen, or null when none is. */`
- Multi-line: summary line, blank line, then details. Use `@param` /
  `@returns` only when they add something the name and type don't (units,
  what null or an empty array means). Never repeat the TypeScript types.
- Describe behavior and intent the name does not already say: edge cases,
  what null means, timing, side effects (network calls, localStorage, timers,
  subscriptions and how to clean them up). Never just restate the name.
- Hooks and components: say what the hook returns, when it re-renders or
  resubscribes, and what it cleans up on unmount. SSE and network code: name
  the endpoint and contract, and say how errors are reported.
- Interface and type fields whose meaning is not obvious get a `/** ... */`
  above the field, not a trailing `// ...`. Keep contract version notes.
- Avoid inline `//` comments. Keep one only for a non-obvious *why* that
  cannot live in a doc comment.
- No references to issues or PRs. Test, generated and config files are exempt.
- When changing behavior, update the doc comment in the same commit.

## Contracts and docs

- `contracts/` are published, versioned interfaces. Other teams build against
  them: add `v2/`, never edit a published version in place.
- ADRs in `docs/docs/adr/` are immutable: supersede with a new numbered ADR
  linking what it replaces. Only the Status field may change
  (Proposed -> Accepted -> Superseded).

## Branches and commits

Follow the branching and commit rules in [CONTRIBUTING.md](CONTRIBUTING.md):
`main` is protected, `dev` is the integration branch all PRs target, and there
is one branch per backlog item, named after it. Commit messages are a short
imperative summary plus a body explaining why; scope commits to your task's
files; never push to `main` or force-push shared branches.
