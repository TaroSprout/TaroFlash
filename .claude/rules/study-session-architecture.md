---
lastUpdated: 2026-11-30T00:00:00Z
paths:
  - 'src/views/study-session/**'
  - 'src/composables/study-session/**'
  - 'src/composables/resume-study-session.ts'
  - 'tests/**/study-session/**'
  - 'tests/helpers/session-harness.js'
---

# Study session

**Owns the study-session lifecycle, the session machine, and the position contract.** Reaches you
editing anything under `src/views/study-session/`, `src/composables/study-session/`, or their tests.

## Lifecycle

- Treat `StudySession` in `session-types.ts` as the single source for the session lifecycle — its
  `status` outside a live session, `record.phase` inside one — read through the
  `session-progress.ts` projections (`lifecycleOf`, `isEnding`).
- Write `status` and `record.phase` only through `reduce` / `reduceAll` in `study-session.ts`.
- **Model boot and load failure as `StudySession` statuses (`loading`, `load-failed`,
  `released`), never as refs.**
- Derive `is_cover` and `display_side` from the lifecycle projection, never track either as
  separate state.
- **End a session only through a record transition** — `stop`, or the finish its own transitions
  reach — never by writing `phase` from outside one.
- Decide stop vs. release on leave in `reduce` (`left`), never at the call site.
- Hold the card-save `saving` flag on the live `StudySession`, never in a ref or the persisted
  record.
- **Fetch the bootstrap by awaiting the query's `refetch()` inside the `api` port**, never by
  reading its cached value.

## The machine

- **Hold every piece of session state in one `StudyState { session, ui }` (`session-state.ts`),
  changed only by `step` in `session-machine.ts`** — position, handoff, award queue, flip, primed
  grade, and rating-preview instant live in `StudyUi`, never in a ref or a second reducer.
- **Never import `vue` into `session-machine.ts`, `session-engine.ts`, `session-runner.ts`, or any
  module they import.**
- **Read the clock and randomness only through the `clock` and `random` ports in the engine shell
  and the runner** — `step` reads time only from `ctx.at`, which `createStudySession` stamps once
  per dispatch.
- **Declare a type the machine modules share in a types-only leaf** — the record and its effects in
  `session-record-types.ts`, the session, its events and effects in `session-types.ts` — never in a
  runtime module a sibling imports back.
- **Dispatch from a component only a `StudyInput` (`session-inputs.ts`)**, never a
  `SessionSettlement` or a `SessionRequest`.
- **Report a `SessionSettlement` only from the runner or the shell's `open()`**, never from Vue.
- **Produce a `SessionRequest` (`graded`, `started`, `left`, `card-save-requested`, …) only inside
  `inputStep`**, never by dispatching it.
- **Keep `step`'s order fixed: `inputStep` → one `reduceAll` fold → reward gate → `settleUi`
  (position → stage → flip → preview)** — a new slice joins that sequence, never a second pass.
- **Turn an award fact into an `AwardEffect` only in `step`'s reward gate** — never in
  `reduceAll`, a record transition, or the runner.
- Tell an award apart only through `isAwardFact` (`session-facts.ts`), never through a second list
  of award kinds.
- **Branch on the event type only inside `inputStep`**, never in `step` after it returns.
- **Give each UI slice a module that exports its state type and its `…On(prev, SliceInput)` row**
  — `positionOn`, `stageOn`, `flipOn`, `previewOn` — and never import
  `session-machine.ts` or `session-inputs.ts` from a slice.
- **React in a slice to the event and the step's `SessionFact`s (`card-served`, award facts)**,
  never by diffing the session against a prior snapshot.
- Never `watch` the lifecycle for the transition into `summary`.
- Add a `SessionFact` kind only together with the slice that reads it.
- Never return facts from `step` — they end inside it.
- **Answer `flip` and `edit-face` by position inside `inputStep`**, never by branching in Vue.
- Keep a summary card's browse-face flip local to `summary-card.vue`, never in `StudyUi`.

## Effects and the shell

- **React to a transition only through a `RunnerEffect` that `step` returns, run by
  `session-runner.ts` through `StudyPorts`** — a fetch, a persist, a fling, an sfx, a prompt, or an
  award is an effect kind, never a callback, an `onChange` hook, or a phase check at the call site.
- **Build each record effect complete in the record transition that emits it** — never as a
  placeholder that `reduceAll` or the shell fills in from the record.
- **Commit a domain transition at its intent, never on an animation's completion** — the handoff
  holds only the departing card's visual.
- **End an animation-gated phase or a prompt by dispatching its completion** (`fling-landed`,
  `announcement-settled`, `flip-in-done`, `delete-confirmed`, `cards-moved`), never by awaiting a
  promise or holding a resolver in `step`.
- **Write a card edit or delete only through a `SessionRequest` whose effect runs through the `api`
  port** — a move alone writes inside the move-target prompt, whose answer returns as `cards-moved`.
- Persist only the record snapshot, at most once per `step`, through `reduceAll` — never `StudyUi`.
- **Keep `createStudySession` (`session-engine.ts`) the only shell, and keep its order commit →
  notify → run effects** — a dispatch nested inside an effect builds on the committed state.
- **Subscribe Vue only through `useStudySession` (`composables/use-study-session.ts`)** — never
  mirror `StudyState` in a second ref or call the engine from a component.
- **Gate rewards once, in `step`'s reward gate on `ctx.rewarding`** — never re-check
  `rewards.enabled()` in a slice, the runner, or a component.
- **Read the reward switch outside the machine only through the `rewards` port's `enabled()`**, as
  `session-controller.ts` hands it to `useSessionEarnings` — never through `useCapabilities`
  outside `useStudyRewardsPort`.

## Position

- **Read where the user is from `StudyUi.position`** — never track a page, stage, open category,
  editor flag, or selection as a separate ref beside it.
- **Change the position only through a pure step in `session-position.ts`** — a new page or mode is
  a new `SessionPosition` variant plus its `backFrom` / `dismissFrom` rows, not an `if` ladder in a
  component.
- **Change a category view's mode only through a `CategoryView → CategoryView` step in
  `category-view.ts`, applied to the position through `categoryStepFrom`.**
- **Add a new category mode as a `CategoryMode` variant plus its `categoryStep` row.**
- **Reconcile the position against the current session in `positionOn`** — stage follows
  lifecycle, overlays drop when their cards are gone; `positionOn` never takes a prior snapshot.
- **Reconcile a category view through `categoryViewOn`, called from `positionOn`** — it drops to
  stats when its cards are gone and prunes the selection to the cards still in it.
- **Hold the study stage in `positionOn` while the departing card is in flight**, whatever the
  lifecycle reached under it.

## Tests

- **Drive the machine through `step` or `createStudySession` with real `StudyEvent`s** — never a
  hand-built "session changed" arrival or a `StudyState` patched into a state no event reaches.
