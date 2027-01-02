---
name: build
description: Plan, build, and open a PR for the next bite of a Notion epic, which this skill scopes first to one reviewable PR (≤600 added lines with tests) and keeps in sync through the build — or, with `--chat`, for a change already settled in this conversation. A `Next` entry with no design yet gets one talked through first, as does any other piece too big for one PR. When only fog is left in the epic, it names the topic blocking the most work and ends. Runs beside other jobs in its own worktree and cleans up once the PR closes. Stops for sign-off on the scope (epic only) and the plan, then opens the PR and shows the running build. Trigger on `/build <epic>`, `/build <epic> <piece>`, "next bite of <epic>", "build <piece> from <epic>", "what's next on <epic>", and on `/build --chat`, "build what we discussed", "build that". `/refactor` wins when the refactor itself still has to be found, and `/refactor <epic>` reshapes what an epic has already built where `/build <epic>` builds its next planned bite; `/scout` wins for settling what an epic leaves undecided; `/jam` wins for open-ended work on an epic; `/architect` wins for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> [<piece>] | --chat'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, to scope the next build from. Required without `--chat`.
  - name: piece
    description: The part of the epic to build toward, one step per build, in your own words or as a `Next` entry names it. Without it, the skill takes the first entry in `Next` that is ready.
  - name: --chat
    description: Build the change this conversation settled, instead of scoping one from an epic.
lastUpdated: 2027-01-01T00:00:00Z
---

## Args

- **`<epic>`**: a leading URL, or the longest run of leading words that names an epic, to scope the next
  build from. → [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`<piece>`**: everything after the epic, the one part of it to build toward.
- **`--chat`**: the change this conversation discussed and the user agreed to. Nothing settled in
  the conversation is an error, not a guess.
- **Neither an epic nor `--chat`, or both**: stop and ask which one.

## First

[Start the job](../job/core.md#start).

## From the conversation

Write the agreed change up as `<proposal>` in the conversation's own terms, name the session, and go
to [Then](#then) with no `<epic-url>`. Its `<record-lines>` are a title in product terms and the
`Done when` criteria the conversation agreed.

## From an epic

1. **[Check for merged builds](../epic/core.md#merged-builds)**, and wait for the epic agent only if you
   dispatched it.
2. **Scope.** Dispatch one subagent with `scope.md` verbatim, filling only `<epic-url>`, `<base>`,
   `<piece>` — the piece the user asked for, in their words, or `none` — and `<taken>` — one line per
   area another job touches, or `none` — and never mention a later step to it. When it reports no
   build, name whatever blocks the epic or the piece asked for, settle any
   [proposal for `Next`](#proposals-for-next), then end the run:
   - **A topic of fog**: name it, and point to `/scout <epic>` when it is under `Talk`, or else to what
     it waits on, or say the user put it off.
   - **A mock**, or a piece of one, that is missing or isn't `Ready for dev`: name it and what
     waits on it.
   - **Items that need only the user's check**: ask the user to check them, naming the tab they are in.
   - **A neighbour's part**: name it, its epic, and any build of it in progress.

   When it proposes a design in place of a build, [talk it through](#talk-the-design-through) first.

   When it scoped the build on an open PR's branch, that branch is `<base>` from here on.
   [Stop](../job/core.md#stops) with the build it proposes, the rules that build follows, its
   [gaps](../epic/read.md#rules-and-gaps), and any [proposal for `Next`](#proposals-for-next). Name the
   `Next` entry the build is a step toward, if any, and the steps left, in one line. When it passed over
   entries ahead of that one, name each and what it waits on, in one line. Pass on the scoper's line about the
   current chapter, when it has one, above the questions and never as one. Answer questions about the
   scope yourself, asking that same subagent for whatever its summary doesn't hold.

3. **Record lines.** On approval, name the session, then ask the scope subagent for the build as one
   line in product terms, its product-observable `Done when` criteria, one pass/fail line each, its
   `Delivers` and `Reshapes` lines per `Build records` in `.claude/rules/epic-authoring.md`, and what it
   leaves for later builds, the steps left included, one line each with why it waits. All but the last
   are `<record-lines>`, with the `Next` entry it builds toward, if any; the record itself waits for the
   plan's approval.
4. **Hand over** the approved scope, with every rule the scoper reported, the answer or default
   for each gap, and its leaves-for-later lines, as `<proposal>`, and the epic's URL as `<epic-url>`.

## Talk the design through

Settle with the user how to build the whole concept, well enough that each build toward it can pick up a step.
How the conversation gets there is up to you.

- **Open with your real opinion**: the scoper's design in plain words, and the choice it hinges on most.
- **Ask at most one question a message**, and make the small calls yourself, in passing.
- **Go back to the same subagent** to check an idea against the code or the epic.
- **When the user says to just build it, ask that subagent for the first step** and carry on from
  the scope stop.
- **Once the user agrees to a design, [send it to the epic](../epic/core.md#keep-the-epic-in-sync) and offer
  to build its first step.** On a yes, have the same subagent scope it, and carry on from the scope stop.

## Proposals for `Next`

- **Ask about the entries the scoper proposes as one question**, each with its place in the order.
- **An [unscheduled rule](../epic/core.md#unscheduled-rules) that joins an entry already there isn't a
  proposal**: leave it out of that question.
- **Send what the user agrees to as a settled line**, with each unscheduled rule that joins an entry
  and each `Next` line the scoper reports out of date, and wait for the epic agent when the run ends there.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with `<proposal>`, `<base>`,
`<record-lines>` of kind `Build`, and `<epic-url>`. With an `<epic>`,
[keep the epic in sync](../epic/core.md#keep-the-epic-in-sync) from the first step through the last
follow-up.
