---
lastUpdated: 2027-01-01T00:00:00Z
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

## Layers

- **Import only downward: the domain (`src/composables/study-session/`) → the machine
  (`src/views/study-session/machine/`) → the shell (`src/views/study-session/shell/`) →
  `useStudySession`.**
- **Reach the domain from outside its folder only through `src/composables/study-session/index.ts`**,
  while files inside it import their siblings directly, never `./index`.
- **Treat `src/composables/study-session/` as a non-Vue domain module, the one exception to
  [`composables`](./composables.md)' "reusable Vue primitive" meaning** — `no-restricted-imports`
  in `vite.config.ts` bans `vue`, `pinia`, `@pinia/colada`, and `@/components/*` there.
- **Keep round rules in the domain's `round*.ts` files, never in `shared/`.**
- **Import how targets climb from `shared/run-climb/`, and a card's forecast and the scheduler from
  `src/utils/review-pacing/`**, never declaring them in the domain.
- **Never import `shell/` from `machine/`** — the machine declares the effects it returns in
  `machine/machine-types.ts`, and the runner consumes them.

## Lifecycle

- Treat `StudySession` in `session-types.ts` as the single source for the session lifecycle — its
  `status` outside a live session, `record.phase` inside one — read through the
  `session-progress.ts` projections (`lifecycleOf`, `isEnding`).
- Write `status` and `record.phase` only through `reduce` / `reduceAll` in `study-session.ts`.
- **Model boot and load failure as `StudySession` statuses (`loading`, `load-failed`,
  `released`), never as refs.**
- Derive `display_side` from the lifecycle projection, never track it as separate state.
- **End a session only through a record transition** — `stop`, or the finish its own transitions
  reach — never by writing `phase` from outside one.
- Decide stop vs. release on leave in `reduce` (`left`), never at the call site.
- **Show the payout for every session that reaches `summary`, even one that banks no clips** —
  never skip it with a Vue check on what the round paid.
- **Read what a round paid only through `outcomeOf` or the view's `round_outcome`.**
- **Set `round.ending` only in `finish` (`session-record.ts`).**
- **Release a session left with no cards and no answers in `reduce`, before it reaches `summary`** —
  at boot (a fresh hand, the next round, a resume) and when a removal takes the last card — with no
  payout and no `close`, never in Vue or at the call site.
- **Start the next round from the payout with the `cash-out` intent, which requests `next-round`**
  — the session goes back to `loading` in the same modal, never through an exit and a reopen.
- Hold the card-save `saving` flag on the live `StudySession`, never in a ref or the persisted
  record.
- **Fetch the bootstrap by awaiting the query's `refetch()` inside the `api` port**, never by
  reading its cached value.

## The machine

- **Hold every piece of session state in one `StudyState { session, ui }` (`session-state.ts`),
  changed only by `step` in `session-machine.ts`** — position, handoff, flip, and primed grade
  live in `StudyUi`, never in a ref or a second reducer.
- **Never import `vue` into `machine/` or `shell/`.**
- **Read the clock and randomness only through the `clock` and `random` ports in the engine shell
  and the runner** — `step` reads time only from `ctx.at`, which `createStudySession` stamps once
  per dispatch.
- **Declare a type the machine modules share in a types-only leaf** — the record and its effects in
  `session-record-types.ts`, the session, its events and effects in `session-types.ts`, the
  settlements, award effects, and `RunnerEffect` in `machine/machine-types.ts`, the intents,
  completions, `StudyInput`, and `StudyEvent` in `machine/study-events.ts` — never in a runtime
  module a sibling imports back.
- **Keep `session-types.ts` domain-only** — a type `reduce` never handles goes in
  `machine/machine-types.ts`.
- **Put the step plumbing (`Step`, `SliceInput`, `NO_EFFECTS`) in `machine/step.ts` and the screen
  effects (fling, sfx, score) in `machine/screen-effects.ts`.**
- **Dispatch from a component only a `StudyInput` (`study-events.ts`)**, never a
  `SessionSettlement` or a `SessionRequest`.
- **Report a `SessionSettlement` only from the runner or the shell's `open()`**, never from Vue.
- **Produce a `SessionRequest` (`graded`, `started`, `left`, `card-save-requested`, …) only inside
  `inputStep`**, never by dispatching it.
- **Keep `step`'s order fixed: `inputStep` → one `reduceAll` fold → reward gate → `settleUi`
  (stage → flip → play → payout → score → position → return)** — a new slice joins that sequence,
  never a second pass; position settles after score because it holds on the settled score, and
  return after position because it reads the settled position.
- **Run that whole sequence for every input**, never with an early return around `settleUi`.
- **Turn an award fact into an `AwardEffect` only in `step`'s reward gate** — never in
  `reduceAll`, a record transition, or the runner.
- Tell an award apart only through `isAwardFact` (`session-facts.ts`), never through a second list
  of award kinds.
- **Interpret an intent only in `inputStep`, and handle a completion (`CompletionInput`) only in the
  `…On` of the slice that owns it** — `step` never branches on the event type.
- **Return a slice's previous state object for an event it doesn't own**, so a stray completion
  leaves `StudyState` identical.
- **Pass a gate that depends on another slice into `…On` as an argument from `settleUi`.**
- **Call `positionOn` in production code only from `settleUi`.**
- **Give each UI slice a module that exports its state type and its `…On(prev, SliceInput)` row**
  — `positionOn`, `stageOn`, `flipOn`, `previewOn`, `returnOn` — and never import
  `session-machine.ts` or `session-inputs.ts` from a slice.
- **React in a slice to the event and the step's `SessionFact`s (`card-served`, award facts)**,
  never by diffing the session against a prior snapshot.
- Never `watch` the lifecycle for the transition into `summary`.
- Add a `SessionFact` kind only together with the slice that reads it.
- Never return facts from `step` — they end inside it.
- **Read points, score, target and reached from a `RoundStanding`, and a card's worth from its
  `Payout`; build a mid-count frame with `standingAt`, never by multiplying points by Fortune outside
  `round*.ts`.**
- **Answer `flip` and `edit-face` by position inside `inputStep`**, never by branching in Vue.

## Effects and the shell

- **React to a transition only through a `RunnerEffect` that `step` returns, run by
  `session-runner.ts` through `StudyPorts`** — a fetch, a persist, a fling, an sfx, a prompt, or an
  award is an effect kind, never a callback, an `onChange` hook, or a phase check at the call site.
- **Build each record effect complete in the record transition that emits it** — never as a
  placeholder that `reduceAll` or the shell fills in from the record.
- **Commit a domain transition at its intent, never on an animation's completion** — the handoff
  holds only the departing card's visual.
- **End an animation-gated phase or a prompt by dispatching its completion** (`fling-landed`,
  `flip-in-done`, `card-returned`, `round-stamped`, `delete-confirmed`, `cards-moved`), never by
  awaiting a promise or holding a resolver in `step`.
- **Read whether the card has stepped aside for a Draw Again offer from its handoff phase
  (`stowed`, `returning`, `turning-up`), through `isCardAway` or the view's `card_away`**, never
  from a ref or an emit in Vue.
- **Write a card edit or delete only through a `SessionRequest` whose effect runs through the `api`
  port** — a move alone writes inside the move-target prompt, whose answer returns as `cards-moved`.
- Persist only the record snapshot, at most once per `step`, through `reduceAll` — never `StudyUi`.
- **Keep `createStudySession` (`session-engine.ts`) the only shell, and keep its order commit →
  notify → run effects** — a dispatch nested inside an effect builds on the committed state.
- **Subscribe Vue only through `useStudySession` (`composables/use-study-session.ts`)** — never
  mirror `StudyState` in a second ref or call the engine from a component.

## Position

- **Read where the user is from `StudyUi.position`** — never track a page, stage, or editor
  flag as a separate ref beside it.
- **Change the position only through a pure step in `session-position.ts`** — a new page or mode is
  a new `SessionPosition` variant plus its `backFrom` / `dismissFrom` rows, not an `if` ladder in a
  component.
- **Put a step that moves within the hand stage — deal, undeal, the pouch — in `hand-position.ts`**,
  applied through `positionAfter`.
- **Reconcile the position against the current session in `positionOn`** — stage follows
  lifecycle, overlays drop when their cards are gone; `positionOn` never takes a prior snapshot.
- **Hold the study stage in `positionOn` while the departing card is in flight or the score is still
  banking**, whatever the lifecycle reached under it — the payout waits for the last count-up.

## Tests

- **Drive the machine through `step` or `createStudySession` with real `StudyEvent`s** — never a
  hand-built "session changed" arrival or a `StudyState` patched into a state no event reaches.
