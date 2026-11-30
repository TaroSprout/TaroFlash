---
lastUpdated: 2026-12-01T00:00:00Z
paths:
  - 'src/views/study-session/**'
  - 'src/composables/study-session/**'
  - 'src/composables/resume-study-session.ts'
---

# Study session

**Owns the study-session lifecycle, engine, and position contract.** Reaches you editing anything under
`src/views/study-session/` or `src/composables/study-session/`.

## Lifecycle

- Treat `StudySession` in `session-types.ts` as the single source for the session lifecycle — its
  `status` outside a live session, `record.phase` inside one — read through the
  `session-progress.ts` projections (`lifecycleOf`, `isEnding`).
- Write `status` and `record.phase` only through `reduce`.
- **Model boot and load failure as `StudySession` statuses (`loading`, `load-failed`,
  `released`), never as refs.**
- Derive `is_cover` and `display_side` from the lifecycle projection, never track either as
  separate state.
- **End a session only through a record transition** — `stop`, or the finish its own transitions
  reach — never by writing `phase` from outside one.
- Decide stop vs. exit on leave in `reduce` (`left`), never at the call site.
- Never `watch` the lifecycle for the transition into `summary`, nor detect it by comparing a prior
  snapshot in the presenter.
- **React to a transition only through the effects `reduce` returns, run by the engine
  (`session-engine.ts`) through `SessionPorts` (`session-ports.ts`)** — a fetch, a persist, a flush,
  a close, or an award is an effect kind, never a callback, an `onChange` hook, or a phase check at
  the call site.
- **Publish what a transition did as `SessionFact`s on the `reduce` result, emitted at the record
  step that caused it** — the engine listener carries facts, never effects; a subscriber reacts to a
  fact, never by comparing two snapshots.

## Engine

- **Declare a type the engine modules share in a types-only leaf** — the record and its effects in
  `session-record-types.ts`, the session, its events and effects in `session-types.ts` — never in a
  runtime module a sibling imports back; the leaves import no runtime module.
- **Send UI input to the session only as a `PresentInput` through the presenter's `dispatch`**; a
  `SessionCommand` reaches the engine only as a presenter `command` effect — never an event, a
  record step, or a write to its state.
- **Subscribe Vue only to the presenter; reach the engine only through the presenter's `session`
  port** — never mirror engine state in a ref.
- **Write a card edit or delete only as a `SessionCommand` whose effect runs through the `api`
  port** — a move alone writes inside the move-target prompt, whose answer returns as `cards-moved`.
- Hold the card-save `saving` flag on the live `StudySession`, never in a ref or the persisted
  record.
- **Read the clock and randomness only through the `clock` and `random` ports in the engine and
  presenter shells**, rating previews included, never inside `reduce` or `present`.
- Never import `vue` into `session-engine.ts`, `session-presenter.ts`, `presenter-shell.ts`, or any
  module they import.
- **Fetch the bootstrap by awaiting the query's `refetch()` inside the `api` port**, never by
  reading its cached value.
- Change the engine listener only by adding a `SessionFact` kind with a consumer — never emit a fact
  nothing reads.
- **Keep position, the card handoff, the award queue, the flip side (study card and summary
  editor), the primed grade, and the rating-preview instant in the presenter**: change them only
  through `present` (`session-presenter.ts`), run its effects through the presenter shell; Vue
  renders the presenter view and dispatches `PresentInput` back.
- **Give each piece of presenter state a slice module that exports its state type and its arrival
  row** — `session-position` (`positionOn`), `session-handoff` for the handoff and award queue
  (`stageOn`), `card-flip` (`flipOn`), `rating-preview` (`previewOn`) — and never import
  `session-presenter.ts` from a slice; `present` composes them in a fixed order (position → stage →
  flip → preview), keeps the cross-slice intents, and keeps `session` as the snapshot they were
  reconciled against.
- **Answer `flip` and `edit-face` by position inside `present`**, never by branching in Vue.
- Keep a summary card's browse-face flip local to `summary-card.vue`, never in the presenter.
- **End an animation-gated phase or a prompt by dispatching its completion input**
  (`fling-landed`, `announcement-settled`, `flip-in-done`, `delete-confirmed`, `cards-moved`), never
  by awaiting a promise or holding a resolver in `present`.
- **Read a transition's awards as award facts from the engine listener; gate rewards once, in the
  engine shell through `rewards.enabled()`** — never re-check the capability in the presenter, a
  composable, or a component.
- **Read the reward decision outside the engine through its `rewarding()`, reached via the
  presenter**, never by calling `rewards.enabled()` again.

## Position

- **Read where the user is from the presenter's `position`** — never track a page, stage, open
  category, editor flag, or selection as a separate ref beside it.
- **Change the position only through a `present` input resolved by a pure step in
  `session-position.ts`** — a new page or mode is a new `SessionPosition` variant plus its
  `backFrom` / `dismissFrom` rows, not an `if` ladder in a component.
- **Reconcile the position against the current session in `positionOn`** — stage follows
  lifecycle, overlays and category views drop when their cards are gone; `positionOn` never takes a
  prior snapshot.
