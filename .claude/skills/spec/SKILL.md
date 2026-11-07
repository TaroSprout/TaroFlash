---
name: spec
description: >-
  Takes an epic from whatever state it is in to groomable tickets that a builder can build with no
  decision of its own. Reconciles instead of running a fixed sequence: every run has an assessor
  agent read the epic's planning pages in Notion and check each against its done-when rules, works
  the earliest failing check through writer and design agents, and stops at one batched gate of the
  user's decisions. The main session coordinates and never reads a page body. Owns the Decisions
  database and the shape of every planning page. Read-only on source. Trigger on `/spec`, "spec
  this epic", "plan this epic", "how does this get built", "where is this epic at". `/spec` wins
  every spec or epic-planning request over the built-in `/plan`. `/architect` stays a standalone
  design pass the user runs by hand; `/groom` still owns one ticket's insides and `Ready`.
argument-hint: '[<epic URL or ID> | <free text>] [--assess]'
arguments:
  - name: '[target]'
    description: An Epic Board URL or ID, or free text naming the epic. Omit to be asked.
  - name: '--assess'
    description: Report the state of every planning page and the next action, then stop. No passes, no writes.
allowed-tools: Read, Bash, Agent, mcp__notion__notion-search, mcp__notion__notion-query-data-sources, mcp__notion__notion-update-page
lastUpdated: 2026-11-07T00:00:00Z
---

# Spec

`/spec` takes an epic to the point where every ticket is groomable and no builder makes a decision
above internal level. An epic can start in any state — a one-line idea, an architecture, scopes in
any shape, tickets already groomed — so every run starts by assessing, never by assuming a stage.

```
spec-assessor → pick every runnable action → dispatch writers and passes in parallel
              → spec-assessor again → repeat until only the user's decisions remain → ⛔ gate
```

Notion holds the state, and agents do the reading and the writing. The user decides Product, System
and Seam decisions and approves pages. Field names, options and data-source URLs live in
[`task-board-schema`](../../rules/task-board-schema.md); page bodies in [`pages`](./pages.md); each
pass's briefs and compare steps in [`passes`](./passes.md).

## Args

- **Epic URL or ID** → plan that epic.
- **Free text** → search the Epic Board for it; ask when two match or none does.
- **Nothing** → ask which epic.
- **`--assess`** → run `spec-assessor`, print its pages table and the next action, and stop.

## Who does what

The main session coordinates. It never fetches a page body, and it reads only the assessor's state
report and the agents' receipts.

| Piece                                                                                           | Owner                                                  | Model   |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------- |
| Read every page and comment, check each against the layer rules, write `state.md`               | [`spec-assessor`](../../agents/spec-assessor.md)       | Sonnet  |
| Pick the next actions, dispatch, compose the gate                                               | main session                                           | —       |
| Decisions rows and the `Waiting on [a decision]` links that point at them; import, fold, revise | [`decision-author`](../../agents/decision-author.md)   | Opus    |
| Architecture, Spec and Scope pages, Glossary rows; compare reports, apply decisions, staleness  | [`spec-page-author`](../../agents/spec-page-author.md) | Opus    |
| Current-shape report                                                                            | `general-purpose`, briefed per [`passes`](./passes.md) | Sonnet  |
| Blind design, blind product reader, tracer, decision check                                      | `general-purpose`, briefed per [`passes`](./passes.md) | Opus    |
| Tickets and spikes                                                                              | [`ticket-author`](../../agents/ticket-author.md)       | its own |

## Run

1. **Make a run folder** in this session's scratchpad directory. Every report goes there as a file,
   and agents pass each other its path, never its contents.
2. **Assess.** Dispatch `spec-assessor` with the epic URL and the run folder. Read `state.md`, and
   nothing else from the run folder.
3. **Pick every runnable action** from `state.md`, per § Next action.
4. **Dispatch them in one message, all with `run_in_background`.** A writer that needs a pass's
   reports is dispatched once both reports exist.
5. **Read each receipt.** A finding a writer returns goes to the agent that owns its level (§ Route
   every finding), in the next dispatch.
6. **Assess again.** The second read checks every write; a write it doesn't see didn't happen.
   Repeat from step 3 until § Next action finds nothing runnable, then open § Gate.

On the first run that writes anything, set the epic's `Status` to `Planning` only when it is
`Backlog`; leave a later status as it is. That is the one write the main session makes.

## The layers

Each layer owns one decision level. A layer is done when every check in its row holds.

| Layer        | Owns level | Done when                                                                                                                                                                                                                                             |
| ------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Epic         | Product    | No Product decision is Open. Every term the epic's pages use has an `Accepted` Glossary row.                                                                                                                                                          |
| Architecture | System     | The page is in the [`pages`](./pages.md) shape. Every part is a Scope row. Every System decision is Decided. `Approved`.                                                                                                                              |
| Scope        | Seam       | The page is in the `pages` shape. `Last pass = Fixed point`. It passes the leaf rule. No Seam decision it owns is Open. `Approved`.                                                                                                                   |
| Spec         | —          | Its build plan starts with a tracer slice, and every slice names its scopes. The last tracer pass found no gap. `Approved`.                                                                                                                           |
| Ticket       | Internal   | Every slice has its tickets, each with `Scopes` and `Slice` set. Every `Decided` decision with `Affects scopes` set has tickets in `Affects tickets`. The decision check found nothing above Internal and no unmet decision. `/groom` set it `Ready`. |

**The leaf rule.** A scope stops splitting when one builder can build it, every open question about
it leaves its contract unchanged, and no part of its inside has a seam another scope uses. A part
that fails one splits into child scopes (`Parent` set), each of which gets its own part pass.

## Assess

`spec-assessor` gives every page one state:

- **missing** — the layer has no page yet.
- **old shape** — the body is not in the `pages` shape. Its content is input to the next pass,
  never trusted as done.
- **failing** — the check that fails is named.
- **done** — every check in its row holds.

An open question written on a page — a `Not yet specified` or `Open questions` bullet, an `Open:` or
`⚠️ unverified` line, an `Unknowns` bullet — fails the page, whatever else it holds.

## Next action

- **Fold and revise before any pass.** Comments that answer a decision, and `Revise` rows, go to
  `decision-author` first; a comment on any other planning page goes to `spec-page-author`.
- **Import next.** While a page holds an open question that no Decisions row holds, `decision-author`
  imports every such page in one job.
- **Apply.** `Decided` rows with `Applied` unchecked go to `spec-page-author`.
- **Then work the earliest layer with a failing page:** Epic, Architecture, Scopes, Spec, Tickets.
  A missing page is created by its layer's pass.
- **Order scopes by `Reads`.** A scope runs its part pass once every scope it reads holds a contract,
  stub or full. Scopes with no unmet `Reads` run their passes in parallel.
- **An Open decision blocks approval, never a pass.** A part pass runs on a scope an Open decision
  affects: the decision is linked at the claim it blocks, and `Last pass` stays short of
  `Fixed point`. A page that an Open decision affects is never `Approved`.
- **When a Spike is Done,** `spec-page-author` writes its result into the scopes it names.
- **Run until blocked.** Stop when every remaining action waits on an Open Product, System or Seam
  decision or on an approval, and every scope has had a part pass since it last changed.

## Route every finding

A finding goes to the layer that owns its level, never to the page where it was found.

| Finding                                                                       | Goes to                                                                                                                      |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| A state a member reaches that the epic does not settle                        | `decision-author`: Product decision, `Epic` set                                                                              |
| A verdict on an existing system                                               | `decision-author`: System decision, `Epic` and `Architecture` set                                                            |
| How the plan is cut: a new part, a split, a merge, which scope owns what      | A planning question at the gate, in chat; never a Decisions row                                                              |
| A question whose answer changes what a scope exposes, guarantees or reads     | `decision-author`: Seam decision, `Owner scope` = the scope that produces the value, `Affects scopes` = the readers          |
| A sub-part another scope also needs                                           | `spec-page-author`: new Scope row with `Parent` and `Reads` set; it gets its own part pass                                   |
| A word a page needs that the Glossary lacks, or a synonym of an existing term | `spec-page-author`: a `Proposed` Glossary row, or an alias on the existing row; asked at the gate in chat                    |
| How a part works inside                                                       | `decision-author`: Internal decision with `Affects scopes` set; `/groom` carries it into tickets                             |
| A question the repo, its rules or the epic already answers                    | Answered on the page from that source, by whoever writes that page; never a Decisions row or a Spike                         |
| A question only a device, a browser or the code can answer                    | `ticket-author`: a Spike, cut at once (→ [`passes`](./passes.md) § Spike); build tickets that need it get it in `Blocked By` |

## Gate

The gate is the user's to-do list in chat: only what has no Decisions row to review. Decisions are
reviewed in Notion, never listed here. Its items come from the agents' receipts.

- **Open with the Notion line** — `N decisions wait in Notion`, linking the epic's Decisions view —
  then the count of chat items and the reply format: `Reply e.g. "1 a, 2 yes"`. No pages table,
  no page states, no notes on how the run went.
- **Chat items, numbered:**
  - **Planning questions** — how the plan is cut. The situation in one sentence, lettered options
    `a)` `b)`, the run's pick marked, and in one clause the cost that separates them.
  - **`Proposed` Glossary terms** — the term, its one-line meaning, accept or rename.
  - **Epic edits** — the exact change, quoted, yes or no.
  - **Pages ready for `Approved`** — yes or no, each.
  - **Calls an agent made that no source supports** — quoted, so the user can overrule them.
- **Product terms only.** No scope names, no skill vocabulary.
- **Only asks.** No edits the run will raise later, no list of what it does next.
- **The user answers decisions on their rows:** accepting the suggested edits and setting
  `Decided`, or setting `Revise` with a comment. The next run applies them.
- **A comment the run applies is resolved, never replied to.** The agent that writes its feedback
  resolves the comment once the write is read back and the page is reviewable again — `Open` for a
  decision, `In Review` for any other page. It never replies and never leaves the comment open.
- **The user's chat answers go to the agent that owns the page:** a planning question or a Glossary
  term to `spec-page-author`, an epic edit to `spec-page-author` with the exact change.
- **Set `Approved` only on the user's word,** page by page.
- **Edit an epic line only after the user says yes** to the exact change.

## Change and staleness

- **A changed answer on a `Decided` row** is a suggested edit on its body, and the row goes back to
  `Open`. A `Ticketed` or `Shipped` row is never edited: set it `Superseded` and write a new row.
- **When a decision changes,** every `Approved` page in its `Affects` fields moves back to
  `In Review`, with a comment that names the decision.
- **When an `Approved` scope's contract changes,** every scope in its `Read by` and every ticket in
  its `Tickets` moves back to `In Review` the same way.

## Finish

- **A `Decided` decision moves to `Ticketed`** once every ticket in its `Affects tickets` links it at
  an AC or `## Tech details` line. A decision that rules something out is carried as a negative AC.
  A decision that no longer bears on a scope or ticket comes off that relation; the decision stands.
- **`Shipped` is `board-agent`'s,** set at `DONE` once every ticket a `Ticketed` decision affects is
  complete; `/spec` never sets it.
- When every ticket passes the decision check, list the tickets for `/groom`, in `Slice` order.
- When every ticket is `Ready` and no decision is Open, set the epic's `Status` to `Ready` only
  when it is `Planning`.

## Other skills

- **`/architect`** is user-invoked only, so `/spec` never calls it. A page it wrote is input: old
  shape until its parts are Scope rows.
- **`/groom`** owns a ticket's insides and `Ready`. `/spec` never sets a ticket `Ready`.
- **The built-in `/plan`** plans a coding task in this session. `/spec` is for an epic on the Epic
  Board.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **Write only this epic's planning pages:** its Architecture, Spec, Scopes, Glossary rows and
  Decisions, and its tickets through `ticket-author`. Any other page changes only on the user's word.
- **Never delete.** A merged-away scope or a replaced decision is set `Superseded`.
- **Every writer reads back its own writes,** and the second assess checks them.

## When NOT to invoke

- A single-file change — build it.
- One ticket's design — `/groom` it.
- User-invoked only.
