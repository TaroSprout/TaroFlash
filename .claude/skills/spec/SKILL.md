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
lastUpdated: 2026-11-10T00:00:00Z
---

# Spec

`/spec` takes an epic to the point where every ticket is groomable and no builder makes a decision
above Internal level. An epic can start in any state, so every run starts by assessing, never by
assuming a stage. A run is one wave, and the user's gate answers are the only thing that moves the
epic from one wave to the next.

Field names, options and data-source URLs live in
[`task-board-schema`](../../rules/task-board-schema.md); page bodies in [`pages`](./pages.md); each
pass's compare steps in [`passes`](./passes.md); the run's mechanics in the
[`spec-wave`](../../workflows/spec-wave.js) workflow.

## Claims and owners

A plan is a set of claims. A claim is one fact about what a member sees, or about what a part
exposes, guarantees or reads. Each claim has one owner page, and the user approves claims, not
wording. Every writer and every check applies this section.

| Claim                                                    | Owner                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| How the whole feature hangs together                     | The epic's `## Shape`                                                                 |
| A state a member reaches, a Product choice               | A Product decision's `### Decision`                                                   |
| The outcome of a System choice                           | A System decision's `### Decision`                                                    |
| What a part does, exposes, guarantees or reads           | That part's scope: its `## Contract`, `Types and fields` included                     |
| What a System outcome changes in an export, type or file | The scope it changes                                                                  |
| How a part works inside                                  | The scope's `Build notes`, then its tickets' `## Tech details`                        |
| What a word means                                        | Its `Accepted` Glossary row (→ [`pages`](./pages.md#glossary-term))                   |
| A mock value — a pixel size, an ink, a duration          | The epic's `## Mock` → `### Values`                                                   |
| User-facing copy                                         | The ticket, once cut. No planning page quotes copy                                    |
| Which parts, decisions and tickets exist                 | Relations: the epic's `Scopes`, `Decisions` and `Tasks`, a scope's `Decisions`        |
| An open question                                         | A Decisions row, a Spike or a `Planning question:` line, linked at the claim it holds |
| What exists today                                        | The code. A `Today` toggle quotes it and the owners above                             |

- **A claim is written on its owner only.** Any other page that needs it mentions the owner's page,
  and never lists what a relation already holds.
- **A fact about a part is read from its owner,** in full, never from a page that reads the part.
- **A settled owner wins.** A `Decided` or later page is the source of truth; a page that
  contradicts it is fixed, never the owner.
- **Two settled pages that state one fact differently are a contradiction.** The fact is written
  nowhere; it is returned as a finding with both pages and both lines quoted, and routed per
  § Route every finding.

### Approved and derived text

**Approved text** is what the user reviews: the epic's `## Shape`, a scope's `## Contract`
(`Types and fields` included) and a decision's `### Decision`. **Derived text** is everything else
on a planning page. An outline stub's domain statement is approved at the gate, as part of the
outline list.

### The write test

Every writer runs it before every write to a planning page, on the text that write adds or changes:

1. **Name what a member would see, or a builder would build, differently.** When it can name
   nothing — a reword, a style fix, a `pages` rule the line predates — it writes nothing.
2. **A line that restates another page's claim is cut,** and the page mentions the owner instead.
3. **Derived text is a direct write.** So is a page's first draft, a domain statement on a `Queued`
   stub, and applying a `Decided` decision's outcome to the pages in its `Affects` fields.
4. **Approved text changes by Notion suggested edit,** one per changed passage
   (`notion-create-suggested-edit`), never a direct write, with a comment on the changed line that
   quotes it and says in one sentence what is now different. `Shape`'s first draft is a suggested
   edit too. The status moves this triggers are § Status moves.
5. **A planning answer or a `Decided` decision that contradicts `Shape`** gets its fix proposed by
   `spec-page-author` as a suggested edit on `Shape`.

The `pages` rules bind the text a write adds or changes, never the lines around it. A settled line
that breaks one stays as it is; only a missing section makes a page old shape.

### The contract test

A question reaches the user only when its answer changes what a member sees or what a scope
exposes, guarantees or reads. Every other question is **Internal**: the writer takes its
recommendation and records it as a build note on the scope (→ [`pages`](./pages.md#scope)).
Internal questions never become Decisions rows. Every writer, check and brief that sorts a question
applies this test as stated here.

### The leaf rule

A scope stops splitting when one builder can build it, every open question about it leaves its
contract unchanged, and no part of its inside has a seam another scope uses. A part that fails one
splits into child scopes (`Parent` set): a planning question at the gate, and each child joins the
outline as `Draft` right after its parent in `Order`.

## Stages

An epic moves through four stages in order. Each owns one decision level, and a stage is done when
every check in its row holds. `spec-assessor` names the earliest stage that is not done; the wave
works that stage only.

| Stage   | Owns level | Done when                                                                                                                                                                                                                                                             | The wave runs                                                                                                                                |
| ------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape   | Product    | The epic's accepted text holds [`Shape`](./pages.md#shape), with no suggested edit pending on it. No Product decision is Open. Every term the epic's pages use has an `Accepted` Glossary row.                                                                        | The Epic pass; the Shape pass too when `Shape` is missing and no suggested edit holds it.                                                    |
| Outline | Plan cut   | Every part has a Scope row with `Epic`, `Order` and `Reads` set and a domain statement (→ [`pages`](./pages.md#outline-stub)). No scope is `Draft` and no `Planning question:` line is open.                                                                          | The Outline pass, once per accepted `Shape`. A later `Draft` stub, such as a split's child, runs no pass and waits for approval at the gate. |
| Focus   | System     | Every scope is in the `pages` shape, has `Last pass = Fixed point`, passes the leaf rule, has no Open Product or System decision affecting it, and is `Decided` or later.                                                                                             | A part pass on the active scope, when it has changed since its last pass.                                                                    |
| Tickets | Internal   | A non-spike ticket exists, each with `Scopes` set and its order in `Blocked By`. Every `Decided` decision with `Affects scopes` set has tickets in `Affects tickets`. The decision check found nothing above Internal and no unmet decision. `/groom` set it `Ready`. | The tracer pass; a `ticket-cut` pass on each scope with a `Decided` decision no ticket carries; a decision check per ticket.                 |

- **Every wave first folds, imports, applies and writes spike results,** in that order, whatever its
  stage: comments that answer a decision and `Revise` rows go to `decision-author`; a comment on any
  other planning page, and a scope the user set `Revise`, to `spec-page-author`; every page holding an open question no Decisions row
  holds goes to `decision-author` in one import job; `Decided` rows with `Applied` unchecked and
  `Done` spikes go to `spec-page-author`.
- **A wave's list is fixed at assess.** A finding a pass returns is filed at the wave's end, never
  turned into a new pass in the same run.
- **A wave with nothing on its list** goes straight to the wave report: every remaining action waits
  on the user.
- **A split pauses Focus.** A new `Draft` child or an open `Planning question:` line puts the epic
  back in the Outline stage, so no part pass runs until the user answers it at the gate.
- **A non-spike ticket exists only once the tracer found no gap.** A spike never counts.

### The active scope

- **The active scope is the scope earliest in `Order` that is not `Decided` or later.** Only it
  gets a part pass; every other scope stays `Queued` and untouched, whatever its findings.
- **The active scope reads its neighbours as they stand:** a `Decided` scope's contract, a `Queued`
  scope's domain statement. A neighbour's missing contract never holds the active scope.
- **An Open decision on the active scope blocks its approval, never its own pass.** The decision is
  linked at the claim it blocks, and `Last pass` stays short of `Fixed point`.
- **A reopened scope becomes the active scope again** when it is earliest in `Order`.

## Status moves

The one table of who moves which `Status`. A move not listed here is never made. `/spec` never sets
`Shipped` (that is `board-agent`'s, at `DONE`) and never sets a ticket `Ready` (that is `/groom`'s).

| Page     | Move                          | When                                                                                                              | Who                        |
| -------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Epic     | `Backlog` → `Planning`        | At the first run's assess.                                                                                        | main session               |
| Epic     | `Planning` → `Ready`          | Every ticket is `Ready` and no decision is Open.                                                                  | main session               |
| Scope    | `Draft` → `Queued`            | The user approves the outline.                                                                                    | `spec-page-author`         |
| Scope    | `Queued` → `Open`             | It becomes the active scope; the wave's first page job, changing nothing else.                                    | `spec-page-author`         |
| Scope    | `Revise` → `Open`             | Its comment's feedback is written.                                                                                | `spec-page-author`         |
| Scope    | `Open` → `Decided`            | The user approves it.                                                                                             | `spec-page-author`         |
| Scope    | `Decided`/`Ticketed` → `Open` | Its contract gets a suggested edit, or a decision in its `Decisions` moves back to Open. Comment names the cause. | the writer of that change  |
| Scope    | `Decided` → `Ticketed`        | The ticket pass has cut its tickets, each with `Scopes` set to it.                                                | `spec-page-author`         |
| Decision | new → `Open`                  | A first draft.                                                                                                    | `decision-author`          |
| Decision | `Open` → `Decided`, `Revise`  | The user, on the row.                                                                                             | user                       |
| Decision | `Revise` → `Open`             | Redrafted as suggested edits.                                                                                     | `decision-author`          |
| Decision | `Decided` → `Open`            | Its `### Decision` gets a suggested edit.                                                                         | `decision-author`          |
| Decision | `Decided` → `Ticketed`        | Every ticket in its `Affects tickets` links it at an AC or `## Tech details` line.                                | `decision-author`          |
| Ticket   | → `Backlog`                   | A scope in its `Scopes` moves back to `Open`.                                                                     | `ticket-author`, at filing |
| any      | → `Superseded`                | Merged away, replaced, or held by a spike. A `Ticketed` or `Shipped` page is never edited; it is superseded.      | its writer                 |

- **Applying a `Decided` decision keeps every `Status`.** Its `Affects scopes` already names every
  scope its outcome changes, readers included.
- **A decision that no longer bears on a scope or ticket comes off that relation;** the decision
  stands.

## Route every finding

A finding goes to the stage that owns its level, never to the page where it was found.

| Finding                                                                       | Goes to                                                                                                                       |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| A state a member reaches that the epic does not settle                        | `decision-author`: Product decision, `Epic` set                                                                               |
| A verdict on an existing system                                               | `decision-author`: System decision, `Epic` and `Affects scopes` set                                                           |
| How the plan is cut: a new part, a split, a merge, which scope owns what      | A planning question at the gate, and a `Planning question:` line on each scope it re-cuts; never a Decisions row              |
| A question whose answer changes what a scope exposes, guarantees or reads     | `decision-author`: System decision, `Affects scopes` = the scope that produces the value and its readers                      |
| A sub-part another scope also needs                                           | A planning question at the gate; on a yes, `spec-page-author` writes a `Draft` stub with `Parent`, `Order` and `Reads` set    |
| A word a page needs that the Glossary lacks, or a synonym of an existing term | `spec-page-author`: a `Proposed` Glossary row, or the synonym added to the term's `Aliases` and the term written in its place |
| A question that fails the contract test, before tickets are cut               | `spec-page-author`: a build note on the scope, with the pick; `ticket-author` carries it into `## Tech details`               |
| A question that fails the contract test, once tickets are cut                 | Not filed; `/groom` settles it                                                                                                |
| Two `Decided` or later pages that state one fact differently                  | `decision-author`: System decision, `Affects scopes` = both pages, both lines quoted                                          |
| A question the repo, its rules or the epic already answers                    | Answered on the page from that source, by whoever writes that page; never a Decisions row or a Spike                          |
| A question only a device, a browser or the code can answer                    | `ticket-author`: a Spike, cut at filing (→ [`passes`](./passes.md#spike)); build tickets that need it get it in `Blocked By`  |

## Assess

`spec-assessor` gives every page one state:

- **missing** — the stage has no page yet.
- **old shape** — the body is not in the `pages` shape. Its content is input to the next pass,
  never trusted as done.
- **failing** — the check that fails is named.
- **done** — every check in its row holds.

An open question written on a page — a `Not yet specified` or `Open questions` bullet, an `Open:` or
`⚠️ unverified` line, an `Unknowns` bullet, a `Planning question:` line — fails the page.

**A `Planning question:` line** is how a question about how the plan is cut outlives the run that
found it. `spec-page-author` writes it on every scope the answer would re-cut, word for word as the
gate asks it, and removes it once it has written the user's answer. It is never imported into
Decisions.

## Run

1. **Resolve the target.** An epic URL or ID plans that epic; free text searches the Epic Board,
   asking when two match or none does; nothing asks which epic.
2. **Make a run folder** in this session's scratchpad. Agents pass each other file paths, never
   contents.
3. **Plan the wave.** Call `Workflow` with `name: "spec-wave"` and
   `args: { epicUrl, runFolder, answers, stopAfter: "assess" }`, where `answers` is the user's reply
   to the last wave report, verbatim, or omitted. Invoking `/spec` is the user's opt-in to it. With
   `--assess`, omit `answers`, print `state.md`'s pages table and `plan.md`, and stop. Otherwise set
   the epic `Status` the result names, if any.
4. **Print `plan.md`** as it stands — a heads-up, never a question — and go straight on.
5. **Run the wave.** Call `Workflow` again with the first call's `scriptPath` and `Run ID` as
   `resumeFromRunId`, and the same `args` without `stopAfter`. Say nothing while it runs.
6. **Print `gate.md`** as it stands — the only other file the main session reads — and stop. A run
   never starts a second wave.

The main session never fetches a page body and dispatches no agent itself; the workflow runs every
agent. Its only Notion write is the epic `Status`.

## The gate

The user answers the wave report in chat and in Notion. The report's format is
[`briefs/gate.md`](./briefs/gate.md).

- **A suggested edit is reviewed in Notion,** never asked in chat.
- **Decisions are reviewed on their rows:** accepting the suggested edits and setting `Decided`, or
  setting `Revise` with a comment.
- **The user's chat answers ride into the next run** as the workflow's `answers`, verbatim, to
  `spec-page-author`, which owns planning answers, Glossary terms, epic edits and approvals.
- **A comment a run applies is resolved, never replied to,** by the agent that writes its feedback,
  once the write is read back.
- **An epic line changes only after the user says yes** to the exact change. `Shape` is the
  exception: it changes through a suggested edit, which changes nothing until the user accepts it.

## Other skills

- **`/architect`** is user-invoked only, so `/spec` never calls it. What it wrote is input to the
  Shape pass, until its parts are Scope rows.
- **`/groom`** owns a ticket's insides and `Ready`.
- **The built-in `/plan`** plans a coding task in this session. `/spec` is for an epic on the Epic
  Board.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **Write only this epic's planning pages:** its `Shape`, Scopes, Glossary rows and Decisions, and
  its tickets through `ticket-author`. Any other page changes only on the user's word.
- **Never delete.** A merged-away scope or a replaced decision is set `Superseded`.
- **Every writer reads back its own writes,** and the closing assess checks them; a write it
  doesn't see didn't happen.

## When NOT to invoke

- A single-file change — build it.
- One ticket's design — `/groom` it.
- User-invoked only.
