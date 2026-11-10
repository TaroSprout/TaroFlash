---
name: spec
description: >-
  Takes an epic from whatever state it is in to groomable tickets that a builder can build with no
  decision of its own. Reconciles instead of running a fixed sequence: every run has an assessor
  agent read the epic's planning pages in Notion and check each against its done-when rules, runs
  one bounded wave of the work whose inputs are settled through writer and design agents, and stops
  at a batched gate of the user's decisions; the next run starts the next wave. The main session
  coordinates and never reads a page body. Owns the Decisions database and the shape of every
  planning page. Read-only on source. Trigger on `/spec`, "spec this epic", "plan this epic", "how
  does this get built", "where is this epic at". `/spec` wins every spec or epic-planning request
  over the built-in `/plan`. `/architect` stays a standalone design pass the user runs by hand;
  `/groom` still owns one ticket's insides and `Ready`.
argument-hint: '[<epic URL or ID> | <free text>] [--assess]'
arguments:
  - name: '[target]'
    description: An Epic Board URL or ID, or free text naming the epic. Omit to be asked.
  - name: '--assess'
    description: Report the state of every planning page and the next action, then stop. No passes, no writes.
allowed-tools: Read, Bash, Agent, Workflow, mcp__notion__notion-search, mcp__notion__notion-query-data-sources, mcp__notion__notion-update-page
lastUpdated: 2026-11-09T00:00:00Z
---

# Spec

`/spec` takes an epic to the point where every ticket is groomable and no builder makes a decision
above internal level. An epic can start in any state — a one-line idea, a written `Shape`, scopes at
any stage, tickets already groomed — so every run starts by assessing, never by assuming a stage.
A run is one wave, and the user's gate answers are the only thing that moves the epic from one wave
to the next.

An epic moves through four phases, in order, and a wave works only the earliest unfinished one:

1. **Shape** — the epic's `Shape`, accepted by the user.
2. **Outline** — every part as a Draft scope holding only its name and its domain statement,
   approved by the user as a list.
3. **Focus** — one scope at a time, in `Order`: its questions, then its contract, until the user
   sets it `Decided`. Every other scope waits as `Queued`.
4. **Tickets** — the tracer, the cut and the decision check, once every scope is `Decided`.

```
spec-wave workflow: answers → assess → prepare → passes → file → check → gate.md
main session: start the wave → read gate.md → ⛔ gate → stop
```

Notion holds the state, and agents do the reading and the writing. The user decides Product and
System decisions, accepts `Shape` and approves scopes. Field names, options and data-source URLs live in
[`task-board-schema`](../../rules/task-board-schema.md); page bodies in [`pages`](./pages.md); each
pass's briefs and compare steps in [`passes`](./passes.md).

## Args

- **Epic URL or ID** → plan that epic.
- **Free text** → search the Epic Board for it; ask when two match or none does.
- **Nothing** → ask which epic.
- **`--assess`** → run `spec-assessor` alone, print its pages table and the wave it would run, and
  stop.

## Who does what

The main session coordinates. It never fetches a page body, and it reads only the wave's
`gate.md`. The [`spec-wave`](../../workflows/spec-wave.js) workflow runs every agent below; the main
session dispatches none of them itself.

| Piece                                                                                            | Owner                                                              | Model   |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ------- |
| Read every page and comment, check each against the layer rules, write `state.md`, list the wave | [`spec-assessor`](../../agents/spec-assessor.md)                   | Sonnet  |
| Run the wave: dispatch, cap, sequence, file                                                      | [`spec-wave`](../../workflows/spec-wave.js) workflow               | —       |
| Start the wave, present the gate, carry the user's answers to the next run                       | main session                                                       | —       |
| Decisions rows and the `Waiting on <mention>` lines that point at them; import, fold, revise     | [`decision-author`](../../agents/decision-author.md)               | Opus    |
| The epic's `Shape`, Scope pages, Glossary rows; compare reports, apply decisions, staleness      | [`spec-page-author`](../../agents/spec-page-author.md)             | Opus    |
| Current-shape report                                                                             | `general-purpose`, briefed from [`briefs/`](./briefs/README.md)    | Sonnet  |
| Blind design, blind product reader, tracer, decision check                                       | `general-purpose`, briefed from [`briefs/`](./briefs/README.md)    | Opus    |
| Tickets and spikes                                                                               | [`ticket-author`](../../agents/ticket-author.md)                   | its own |
| Compose `gate.md` from the receipts                                                              | `general-purpose`, briefed by [`briefs/gate.md`](./briefs/gate.md) | Sonnet  |

## Run

1. **Make a run folder** in this session's scratchpad directory. Every report and receipt goes
   there as a file, and agents pass each other its path, never its contents.
2. **Start the wave.** Call `Workflow` with `name: "spec-wave"` and
   `args: { epicUrl, runFolder, answers }` — `answers` is the user's reply to the last gate,
   verbatim, or omitted. Invoking `/spec` is the user's opt-in to this workflow. The workflow runs,
   in order:
   1. **Answers** — `spec-page-author` writes the user's gate answers.
   2. **Assess** — `spec-assessor` writes `state.md` and `scopes.md` and returns the wave's list per
      § Next action. The list is fixed for the run: a receipt never adds a pass to it, and neither
      does a decision the user settles while the run is going.
   3. **Prepare** — folds, revises and imports, then applies and spike results.
   4. **Passes** — each pass's report agents, then the writer that compares them, per
      [`passes`](./passes.md).
   5. **File** — every finding in every receipt is routed per § Route every finding: one
      `decision-author` job and one `ticket-author` job, then one `spec-page-author` job for Glossary
      rows, `Planning question:` lines and spike links. Filing records a finding; the work it
      creates waits for the next wave.
   6. **Check** — `spec-assessor` writes `state-end.md`. A write it doesn't see didn't happen.
   7. **Gate** — the gate composer writes `gate.md` per § Gate.
3. **Say nothing while it runs.** No line per finished agent; the workflow's progress view is the
   user's.
4. **When it returns, read `gate.md`** — and nothing else from the run folder — present it per
   § Gate, and stop. The run never starts a second wave.

On the first run that writes anything, set the epic's `Status` to `Planning` only when it is
`Backlog`; leave a later status as it is. That is the one write the main session makes.

## The layers

Each layer owns one decision level. A layer is done when every check in its row holds.

| Layer   | Owns level | Done when                                                                                                                                                                                                                                                             |
| ------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Epic    | Product    | Its accepted text holds [`Shape`](./pages.md#shape), with no suggested edit pending on it. No Product decision is Open. Every term the epic's pages use has an `Accepted` Glossary row.                                                                               |
| Outline | Plan cut   | Every part has a Scope row with `Epic`, `Order` and `Reads` set and a domain statement (→ [`pages`](./pages.md#outline-stub)). No scope is `Draft` and no `Planning question:` line is open.                                                                          |
| Scope   | System     | The page is in the `pages` shape. `Last pass = Fixed point`. It passes the leaf rule. No Product or System decision that affects it is Open. `Decided` or later.                                                                                                      |
| Ticket  | Internal   | A non-spike ticket exists, each with `Scopes` set and its order in `Blocked By`. Every `Decided` decision with `Affects scopes` set has tickets in `Affects tickets`. The decision check found nothing above Internal and no unmet decision. `/groom` set it `Ready`. |

**A non-spike ticket exists only once the tracer found no gap,** so that ticket is the record of the
tracer's result. A spike never counts.

**The leaf rule.** A scope stops splitting when one builder can build it, every open question about
it leaves its contract unchanged, and no part of its inside has a seam another scope uses. A part
that fails one splits into child scopes (`Parent` set): a planning question at the gate, and each
child joins the outline as `Draft` right after its parent in `Order`.

**The contract test.** A question reaches the user only when its answer changes what a member sees
or what a scope exposes, guarantees or reads. Every other question is Internal: the writer takes
its recommendation and records it as a build note on the scope (→ [`pages`](./pages.md#scope)).
Internal questions never become Decisions rows.

## Assess

`spec-assessor` gives every page one state:

- **missing** — the layer has no page yet.
- **old shape** — the body is not in the `pages` shape. Its content is input to the next pass,
  never trusted as done.
- **failing** — the check that fails is named.
- **done** — every check in its row holds.

An open question written on a page — a `Not yet specified` or `Open questions` bullet, an `Open:` or
`⚠️ unverified` line, an `Unknowns` bullet, a `Planning question:` line — fails the page, whatever
else it holds.

**A `Planning question:` line** is how a question about how the plan is cut outlives the run that
found it. `spec-page-author` writes it on every scope the answer would re-cut, word for word as the
gate asks it, and removes it once it has written the user's answer. It is never imported into
Decisions.

## Next action

- **Fold and revise before any pass.** Comments that answer a decision, and `Revise` rows, go to
  `decision-author` first; a comment on any other planning page goes to `spec-page-author`.
- **Import next.** While a page holds an open question that no Decisions row holds, `decision-author`
  imports every such page in one job.
- **Apply.** `Decided` rows with `Applied` unchecked go to `spec-page-author`.
- **Then work the earliest layer with a failing page:** Epic, Outline, Scope, Ticket. A wave never
  works two layers.
- **Epic layer:** the Epic pass, then the Shape pass when `Shape` is missing and no suggested edit
  holds it. A `Shape` waiting as a suggested edit holds the Outline pass until the user accepts it.
- **Outline layer:** the Outline pass, once `Shape` is accepted. It writes every part as a `Draft`
  stub; the gate asks the user to approve the list. An approved stub is `Queued`. The pass runs
  once per accepted `Shape`; a later `Draft` stub, such as a split's child, runs no pass and only
  waits for its approval at the gate.
- **Scope layer — one active scope.** The active scope is the scope earliest in `Order` that is not
  `Decided` or later. Only it gets a part pass, and only when it has changed since its last pass.
  Every other scope stays `Queued`, untouched, whatever its findings.
- **The active scope reads its neighbours as they stand:** a `Decided` scope's contract, a
  `Queued` scope's domain statement. A neighbour's missing contract never holds the active scope.
- **An Open decision on the active scope blocks its approval, never its own pass.** The decision is
  linked at the claim it blocks, and `Last pass` stays short of `Fixed point`. A page that an Open
  decision affects is never `Decided`.
- **A reopened scope becomes the active scope again** when it is earliest in `Order` (→ § Change
  and staleness).
- **Ticket layer:** the tracer pass, once every scope is `Decided`.
- **When a Spike is Done,** `spec-page-author` writes its result into the scopes it names.
- **A wave with nothing on its list** goes straight to § Gate: every remaining action waits on the
  user.

## Route every finding

A finding goes to the layer that owns its level, never to the page where it was found.

| Finding                                                                       | Goes to                                                                                                                                                     |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A state a member reaches that the epic does not settle                        | `decision-author`: Product decision, `Epic` set                                                                                                             |
| A verdict on an existing system                                               | `decision-author`: System decision, `Epic` and `Affects scopes` set                                                                                         |
| How the plan is cut: a new part, a split, a merge, which scope owns what      | A planning question at the gate, in chat, and a `Planning question:` line on each scope it re-cuts; never a Decisions row                                   |
| A question whose answer changes what a scope exposes, guarantees or reads     | `decision-author`: System decision, `Affects scopes` = the scope that produces the value and its readers                                                    |
| A sub-part another scope also needs                                           | A planning question at the gate; on a yes, `spec-page-author` writes a `Draft` stub with `Parent`, `Order` and `Reads` set                                  |
| A word a page needs that the Glossary lacks, or a synonym of an existing term | `spec-page-author`: a `Proposed` Glossary row, or the synonym added to the term's `Aliases` and the term written in its place; asked at the gate in chat    |
| How a part works inside, or any question that fails the contract test         | `spec-page-author`: a build note on the scope, with the pick; `ticket-author` carries it into `## Tech details`, `/groom` settles it. Never a Decisions row |
| A question the repo, its rules or the epic already answers                    | Answered on the page from that source, by whoever writes that page; never a Decisions row or a Spike                                                        |
| A question only a device, a browser or the code can answer                    | `ticket-author`: a Spike, cut at once (→ [`passes`](./passes.md) § Spike); build tickets that need it get it in `Blocked By`                                |

## Gate

The gate is the user's to-do list in chat: only what has no Decisions row to review. Decisions are
reviewed in Notion, never listed here. Its items come from the agents' receipts.

- **Open with the Notion line** — `N decisions wait in Notion`, linking the epic's Decisions view,
  plus the epic's link when a `Shape` suggested edit waits on it — then the count of chat items and
  the reply format: `Reply e.g. "1 a, 2 yes"`. No pages table, no page states, no notes on how the
  run went.
- **Then the open count:** Open Product and System decisions plus `Planning question:` lines, from
  `state.md` to `state-end.md`. When it grew, the gate says so and recommends answering before the
  next run.
- **Chat items, numbered:**
  - **The outline** — in the Outline phase only, and as the only item: each part's name and domain
    statement, in `Order`, then approve as a list, or name what to add, merge, split or rename.
  - **Planning questions** — how the plan is cut. The situation in one sentence, lettered options
    `a)` `b)`, the run's pick marked, and in one clause the cost that separates them.
  - **`Proposed` Glossary terms** — the term, its one-line meaning, accept or rename.
  - **Epic edits** — the exact change, quoted, yes or no.
  - **The active scope, ready for `Decided`** — yes or no.
  - **Calls an agent made that no source supports** — quoted, so the user can overrule them.
- **Product terms only.** No skill vocabulary, and no scope names outside the outline item and the
  active scope's approval.
- **Only asks.** No edits the run will raise later, no list of what it does next.
- **The user answers decisions on their rows:** accepting the suggested edits and setting
  `Decided`, or setting `Revise` with a comment. The next run applies them.
- **A comment the run applies is resolved, never replied to.** The agent that writes its feedback
  resolves the comment once the write is read back and the page is reviewable again — `Open` for a
  decision or a scope. It never replies and never leaves the comment open.
- **The user's chat answers ride into the next run** as the workflow's `answers`, verbatim; its
  first step hands them to `spec-page-author`, which owns planning answers, Glossary terms, epic
  edits and approvals.
- **Set a scope `Queued` or `Decided` only on the user's word.** An approved outline sets every
  `Draft` stub `Queued`; an approval of the active scope sets it `Decided`. A scope the user sets `Revise`
  goes to `spec-page-author` with its comment, like a comment.
- **Edit an epic line only after the user says yes** to the exact change. `Shape` is the exception:
  it changes through a suggested edit, which changes nothing until the user accepts it.

## Change and staleness

- **A changed answer on a `Decided` row** is a suggested edit on its body, and the row goes back to
  `Open`. A `Ticketed` or `Shipped` row is never edited: set it `Superseded` and write a new row.
- **When a decision changes,** every `Decided` or `Ticketed` scope in its `Affects` fields moves back
  to `Open`, with a comment that names the decision.
- **When a `Decided` or `Ticketed` scope's contract changes,** every scope in its `Read by` moves
  back to `Open`, and every ticket in its `Tickets` back to `In Review`, the same way. A `Shipped`
  scope is never edited: set it `Superseded` and write a new scope.
- **When a planning answer or a `Decided` decision contradicts `Shape`,** `spec-page-author` proposes
  the fix as a suggested edit.

## Finish

- **A `Decided` decision moves to `Ticketed`** once every ticket in its `Affects tickets` links it at
  an AC or `## Tech details` line. A decision that rules something out is carried as a negative AC.
  A decision that no longer bears on a scope or ticket comes off that relation; the decision stands.
- **A `Decided` scope moves to `Ticketed`** once the ticket pass has cut its tickets, each with
  `Scopes` set to it. `spec-page-author` sets it.
- **`Shipped` is `board-agent`'s,** set at `DONE` once every ticket a `Ticketed` decision or scope affects is
  complete; `/spec` never sets it.
- When every ticket passes the decision check, list the tickets for `/groom`, in `Blocked By` order.
- When every ticket is `Ready` and no decision is Open, set the epic's `Status` to `Ready` only
  when it is `Planning`.

## Other skills

- **`/architect`** is user-invoked only, so `/spec` never calls it. What it wrote is input to the
  Shape pass, until its parts are Scope rows.
- **`/groom`** owns a ticket's insides and `Ready`. `/spec` never sets a ticket `Ready`.
- **The built-in `/plan`** plans a coding task in this session. `/spec` is for an epic on the Epic
  Board.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **Write only this epic's planning pages:** its `Shape`, Scopes, Glossary rows and Decisions, and
  its tickets through `ticket-author`. Any other page changes only on the user's word.
- **Never delete.** A merged-away scope or a replaced decision is set `Superseded`.
- **Every writer reads back its own writes,** and the second assess checks them.

## When NOT to invoke

- A single-file change — build it.
- One ticket's design — `/groom` it.
- User-invoked only.
