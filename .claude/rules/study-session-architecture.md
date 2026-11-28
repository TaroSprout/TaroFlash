---
lastUpdated: 2026-11-28T00:00:00Z
paths:
  - 'src/views/study-session/**'
---

# Study session

**Owns the study-session lifecycle and position contract.** Reaches you editing anything under
`src/views/study-session/`.

## Lifecycle

- Treat `SessionRecord.phase` in `session-record.ts` as the single source for the session
  lifecycle, read through the `session-progress.ts` projections (`lifecycleOf`, `isEnding`).
- Derive `is_cover` and `display_side` from the lifecycle projection, never track either as
  separate state.
- **End a session only through a record transition** — `stop`, or the finish its own transitions
  reach — never by writing `phase` from outside one.
- Never `watch` the lifecycle for the transition into `summary`.
- **React to a transition only through the effects it returns, run by `useSessionEffects`
  (`composables/session-effects.ts`)** — a flush, a close, or an award is an effect kind, never a
  callback or a phase check at the call site.

## Position

- **Read where the user is from the navigator's `SessionPosition`
  (`composables/session-navigator.ts`)** — never track a page, stage, open category, or editor flag
  as a separate ref beside it.
- **Change the position only through a navigator transition, resolved by a pure step in
  `session-position.ts`** — a new page or mode is a new `SessionPosition` variant plus its
  `backFrom` / `dismissFrom` rows, not an `if` ladder in a component.
