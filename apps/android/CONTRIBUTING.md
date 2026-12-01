# Android App Rules

This document gives the rules for the Android app code. All team members must follow these rules.

## 1. Layer Rules

The code has layers. Data moves in one direction only.

```text
app/ (screens) → hooks/ → api/ + services/ → state/ + utils/
```

- Screens in `app/` import from `hooks/` and `components/`.
- `hooks/` import from `api/`, `services/`, `state/`, and `utils/`.
- `api/` and `services/` import from `types/` and `utils/` only.
- `state/` and `utils/` are pure. They do not make requests, start timers, or read the clock.

### Screens

- A screen puts hooks and components together. It does not call the API directly.
- A screen does not hold business logic. That logic lives in a hook or a service.

### Hooks

- A hook connects side effects (API calls, timers, scanners) to state.
- A hook gets its side effects as parameters. For example: `useBeaconScanner(scanner)`. Change the implementation, not the hook.
- A hook never returns a promise that rejects. Errors become state or a toast.

### API and services

- One module per endpoint or task: `postConnectionEvent.ts`, `fetchWithTimeout.ts`.
- Every request goes through `fetchWithTimeout`. It adds the auth headers and a deadline.
- `src/types/` is the only place that describes what the backend sends. A zod schema comes in. A camelCase type comes out.

## 2. Component Rules

- Components are functions, not classes.
- A component shows state and reports events (`onStart`, `onSelect`). It does not fetch data or make decisions.
- Keep styles in a `StyleSheet.create` at the bottom of the file.
- Name component files `PascalCase.tsx`. Name hooks, API modules, services, and utils `camelCase.ts`. The file name matches the export.
- Use the `@/` import alias for everything inside `src/`.

## 3. State Rules

- Local state uses `useReducer`. The reducer is pure: same input, same output, no side effects.
- Small app-wide stores (toast, pending records) live as plain modules in `state/`. You can call them outside React.
- The phone is the source of truth for event time. Read `Date.now()` when the action happens, not inside a reducer.

## 4. Tests

- Tests live next to the code as `*.test.ts`. Run them with `npm test`.
- Test behavior, not implementation.
- Test reducers as plain `(state, action) → state`.
- Test hooks by driving their callbacks.
- Test API modules with a stubbed `fetch`.
- Do not test private helpers.

## 5. Docs and Comments

- Write a TSDoc comment for every exported component, hook, function, type, and module.
- Use one imperative sentence. End it with a period.
- Say what the name does not say. For example: edge cases, what `null` means, what the code cleans up on unmount.
- Do not use inline `//` comments when a doc comment can carry the meaning.
- Expo changes fast. Read the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before you write Expo-specific code.
