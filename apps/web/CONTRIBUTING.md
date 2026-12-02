# Frontend Rules

This document gives the rules for our web dashboard code. All persons on the team must follow these rules.

## 1. Layer Rules

The code has three layers. The data moves in one direction only.

```text
Component → Hook → API → Backend
```

- `components` imports from `hooks`, `api` and `utils`.
- `hooks` imports from `api`.
- `api` imports from `api` only.
- `utils` holds pure functions. It can import types from `api`.

### Component

- A component renders the UI. It gets data from a hook or calls one `api` function.
- A component does not call `fetch` directly.
- Components are functions, not classes.
- One exported component per file, as the default export. Small helper components can share the file.
- A component that needs its own styles has a plain CSS file with the same name next to it, and imports it.


### Hook

- A hook holds stateful logic: subscriptions, timers, polling and listeners.
- A hook is named `useX`. A shared hook lives in `hooks/useX.ts`. A hook that only one component uses can stay in that component's file.
- A hook cleans up everything it starts when the component unmounts.


### API

- The API layer is a set of functions, not classes.
- Every REST call goes through `authFetch`. It adds the `Authorization` header.
- Use fetch-event-source for SSE streams. Do not use EventSource, because it cannot send headers.
- Types for API data keep the field names from `contracts/` (snake_case).
- If a component needs another shape, write a mapper in `api/`. Example: `dashboardMapper.ts`.

## 2. Function Rules

- A function does one thing only.
- React Compiler is on. Do not add `useMemo`, `useCallback` or `memo` before you check that the compiler does not already do it.

## 3. Types and Data

- Use string union types, not `enum`. The type check fails on `enum`.
- Import types with `import type`. The type check fails without it.
- Config comes from `import.meta.env.VITE_*`. Add each new variable to `.env.example`.
- Do not put secrets in a `VITE_` variable. Vite puts its value in the bundle as plain text.

## 4. Errors

- An `api` function throws an `Error` on a non-2xx response. Use the `message` from the contract's error body when there is one.
- Do not return `false` or error codes. `null` is acceptable when the doc comment says what it means.
- A stream does not throw. It reports errors through its `onError` callback and keeps retrying.
- A hook gives errors to the component as state. A stream hook keeps the last known data while it reconnects.
- A component catches errors from `api` calls. A failed request must not crash the page.

## 5. Tests and Docs

- Write one doc comment for each module and each exported function, hook, component and type. Follow the TSDoc rules in [AGENTS.md](../../AGENTS.md).
- A test file sits next to its source file: `X.test.ts` or `X.test.tsx` for `X.ts` or `X.tsx`.
- Tests use Vitest and React Testing Library. A test that renders or uses the DOM starts with `// @vitest-environment jsdom`.
- Coverage must stay at 80% or more. `npm run coverage` fails below that.
- Before you push, run `npm run build`, `npm run lint` and `npm run coverage`.
