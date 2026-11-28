---
lastUpdated: 2026-11-28T00:00:00Z
paths:
  - 'src/views/study-session/**'
---

# Study session

**Owns the study-session lifecycle and position contract.** Reaches you editing anything under
`src/views/study-session/`.

## Lifecycle

- Treat `SessionState` in `session-engine.ts` as the single source for the session lifecycle
  (`loading -> cover -> studying -> summary`) — derive `is_cover` and `display_side` from it, never
  track either as separate state.
- **End a session only through `engine.stop()` or the engine's own finish, and react to the end in
  its `onEnded` callback** — never write `state` from outside the engine, and never `watch` it for
  the transition into `summary`.

## Position

- **Read where the user is from the navigator's `SessionPosition`
  (`composables/session-navigator.ts`)** — never track a page, stage, open category, or editor flag
  as a separate ref beside it.
- **Change the position only through a navigator transition, resolved by a pure step in
  `session-position.ts`** — a new page or mode is a new `SessionPosition` variant plus its
  `backFrom` / `dismissFrom` rows, not an `if` ladder in a component.
