---
name: spec
description: >-
  Takes an epic from whatever state it is in to groomable tickets that a builder can build with no
  decision of its own. Every run assesses the epic's planning pages in Notion, runs one wave of the
  work whose inputs are settled through writer and design agents, and stops at a batched gate of the
  user's decisions. Owns the Decisions database and the shape of every planning page. Read-only on
  source. Trigger on `/spec`, "spec this epic", "plan this epic", "how does this get built", "where
  is this epic at". `/spec` wins every spec or epic-planning request over the built-in `/plan`, which
  plans a coding task. `/architect` stays a standalone design pass the user runs by hand; `/groom`
  owns one ticket's insides and `Ready`.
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
above Internal level. A run is one wave, and the user's gate answers are the only thing that moves
the epic from one wave to the next.

Fields live in [`task-board-schema`](../../rules/task-board-schema.md); page bodies in
[`pages`](./pages.md); each pass's steps in [`passes`](./passes.md); the run's mechanics in the
[`spec-wave`](../../workflows/spec-wave.js) workflow.

## Claims and owners

A plan is a set of claims. A claim is one fact about what a member sees, or about what a part
exposes, guarantees or reads. Each claim has one owner page, and the user approves claims, not
wording.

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
  nowhere; it is returned as a finding with both pages and both lines quoted.

### The write test

**Approved text** is what the user reviews: the epic's `## Shape`, a scope's `## Contract`
(`Types and fields` included) and a decision's `### Decision`. **Derived text** is everything else.
Every writer runs these on the text a write adds or changes, never the lines around it:

1. **Name what a member would see, or a builder would build, differently.** When it can name
   nothing — a reword, a style fix, a `pages` rule the line predates — it writes nothing.
2. **Derived text is a direct write.** So is a page's first draft other than `Shape`'s, a domain
   statement on a `Queued` stub, and applying a `Decided` decision, whose approval was the user
   setting it `Decided`.
3. **Every other change to approved text is a Notion suggested edit,** one per changed passage
   (`notion-create-suggested-edit`), with a comment on the changed line that quotes it and says in
   one sentence what is now different. `Shape`'s first draft is one too.
4. **A planning answer or a `Decided` decision that contradicts `Shape`** gets its fix proposed by
   `spec-page-author` as a suggested edit on `Shape`.

### The contract test

A question reaches the user only when its answer changes what a member sees or what a scope
exposes, guarantees or reads. Every other question is **Internal**, never a Decisions row. A brief,
which reads nothing else, carries this test word for word.

### The leaf rule

A scope stops splitting when one builder can build it, every open question about it leaves its
contract unchanged, and no part of its inside has a seam another scope uses. A part that fails one
splits into `Draft` child scopes (`Parent` set), each right after its parent in `Order`, approved
at the gate with the outline.

## Stages

An epic moves through four stages in order. Each owns one decision level, and a stage is done when
every check in its row holds. `spec-assessor` names the earliest stage that is not done; the wave
works that stage only.

| Stage   | Owns level | Done when                                                                                                                                                                                                                                                                     | The wave runs                                                                                                                |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Shape   | Product    | The epic's accepted text holds [`Shape`](./pages.md#shape), with no suggested edit pending on it. No Open Product decision has `Affects scopes` empty. Every term `Shape` uses has an `Accepted` Glossary row.                                                                | The Epic pass; the Shape pass too when `Shape` is missing and no suggested edit holds it.                                    |
| Outline | Plan cut   | Every part has a Scope row with `Epic`, `Order` and `Reads` set and a domain statement (→ [`pages`](./pages.md#outline-stub)). No scope without a `Parent` is `Draft`.                                                                                                        | The Outline pass, once per accepted `Shape`. A later `Draft` stub, such as a split's child, runs no pass.                    |
| Focus   | System     | Every scope is in the `pages` shape, has `Last pass = Fixed point`, passes the leaf rule, has no Open Product or System decision affecting it, no `Planning question:` line and no `Draft` child, uses only terms with an `Accepted` Glossary row, and is `Decided` or later. | A part pass on the active scope, when it has changed since its last pass.                                                    |
| Tickets | Internal   | A non-spike ticket exists, each with `Scopes` set and its order in `Blocked By`. Every `Decided` decision with `Affects scopes` set has tickets in `Affects tickets`. The decision check found nothing above Internal and no unmet decision. `/groom` set it `Ready`.         | The tracer pass; a `ticket-cut` pass on each scope with a `Decided` decision no ticket carries; a decision check per ticket. |

- **Every wave first runs its prepare jobs, whatever its stage:** `decision-author`'s, then
  `spec-page-author`'s. `decision-author` gets comments that answer a decision, `Revise` rows, one
  import job for every page holding an open question no Decisions row holds, supersedes, and rows
  due `Ticketed`. `spec-page-author` gets comments on any other planning page, `Revise` scopes,
  `Decided` rows with `Applied` unchecked, `Done` spikes, stale scopes, and scopes due `Ticketed`.
- **Only a row's checks name the stage.** A user's answer never moves the epic past a stage whose
  checks fail.
- **A wave's list is fixed at assess.** A finding a pass returns is filed at the wave's end, never
  turned into a new pass in the same run.

### The active scope

- **The active scope is the scope earliest in `Order` that is neither `Draft` nor `Decided` or
  later.** Only it
  gets a part pass, and only its body is written; every other scope stays as it is, whatever its
  findings.
- **The active scope reads its neighbours as they stand:** a `Decided` scope's contract, a `Queued`
  scope's domain statement. A neighbour's missing contract never holds the active scope.
- **An Open decision on the active scope blocks its approval, never its own pass.**

## Status moves

A move not listed here is never made. `Shipped` is `board-agent`'s and a ticket's `Ready` is
`/groom`'s.

| Page     | Move                          | When                                                                                                                    | Who                        |
| -------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Epic     | `Backlog` → `Planning`        | At the first run's assess.                                                                                              | main session               |
| Epic     | `Planning` → `Ready`          | Every ticket is `Ready` and no decision is Open.                                                                        | main session               |
| Scope    | `Draft` → `Queued`            | The user approves the outline.                                                                                          | `spec-page-author`         |
| Scope    | `Queued` → `Open`             | It becomes the active scope; the wave's first page job, changing nothing else.                                          | `spec-page-author`         |
| Scope    | `Revise` → `Open`             | Its comment's feedback is written.                                                                                      | `spec-page-author`         |
| Scope    | `Open` → `Decided`            | The user approves it.                                                                                                   | `spec-page-author`         |
| Scope    | `Decided`/`Ticketed` → `Open` | Its contract gets a suggested edit, or a decision in its `Decisions` moves back to Open. Comment names the cause.       | the writer of that change  |
| Scope    | `Decided` → `Ticketed`        | The ticket pass has cut its tickets, each with `Scopes` set to it.                                                      | `spec-page-author`         |
| Decision | new → `Open`                  | A first draft.                                                                                                          | `decision-author`          |
| Decision | `Open` → `Decided`, `Revise`  | The user, on the row.                                                                                                   | user                       |
| Decision | `Revise` → `Open`             | Redrafted as suggested edits.                                                                                           | `decision-author`          |
| Decision | `Decided` → `Open`            | Its `### Decision` gets a suggested edit.                                                                               | `decision-author`          |
| Decision | `Decided` → `Ticketed`        | Every ticket in its `Affects tickets` links it at an AC or `## Tech details` line.                                      | `decision-author`          |
| Ticket   | → `Backlog`                   | A scope in its `Scopes` moves back to `Open`.                                                                           | `ticket-author`, at filing |
| any      | → `Superseded`                | Merged away, replaced, or held by a spike. A `Ticketed` decision or a `Shipped` page is never edited; it is superseded. | its writer                 |

- **Applying a `Decided` decision keeps every `Status`,** a `Ticketed` scope's included. Its
  `Affects scopes` already names every scope its outcome changes, readers included.
- **Applying skips a `Draft` or `Queued` stub.** The stub's first part pass applies every `Decided`
  decision in its `Decisions`.
- **A decision that no longer bears on a scope or ticket comes off that relation;** the decision
  stands.

## Route every finding

A finding goes to the stage that owns its level, never to the page where it was found.

| Finding                                                                       | Goes to                                                                                                                           |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| A state a member reaches that the epic does not settle                        | `decision-author`: Product decision, `Epic` set, `Affects scopes` = every scope the answer changes, empty only before the outline |
| A verdict on an existing system                                               | `decision-author`: System decision, `Epic` and `Affects scopes` set                                                               |
| A question whose answer changes what a scope exposes, guarantees or reads     | `decision-author`: System decision, `Affects scopes` = the scope that produces the value and its readers                          |
| Two `Decided` or later pages that state one fact differently                  | `decision-author`: System decision, `Affects scopes` = both pages                                                                 |
| How the plan is cut: a new part, a merge, which scope owns what               | `spec-page-author`: a planning question (→ § Assess)                                                                              |
| A sub-part another scope also needs, or a scope that fails the leaf rule      | `spec-page-author`: `Draft` child stubs (→ § The leaf rule), with `Order` and `Reads` set                                         |
| A word a page needs that the Glossary lacks, or a synonym of an existing term | `spec-page-author`: a `Proposed` Glossary row, or the synonym added to the term's `Aliases` and the term written in its place     |
| A question that fails the contract test, before tickets are cut               | `spec-page-author`: a build note on the scope, with the pick; `ticket-author` carries it into `## Tech details`                   |
| A question that fails the contract test, once tickets are cut                 | Not filed; `/groom` settles it                                                                                                    |
| A question the repo, its rules or the epic already answers                    | Answered on the page from that source, by whoever writes that page; never a Decisions row or a Spike                              |
| A question only a device, a browser or the code can answer                    | `ticket-author`: a Spike (→ [`passes`](./passes.md#spike)); build tickets that need it get it in `Blocked By`                     |

## Assess

`spec-assessor` gives every page one state:

- **missing** — the stage has no page yet.
- **old shape** — the body lacks a section its `pages` shape requires. Its content is input to the
  next pass, never trusted as done.
- **failing** — the check that fails is named.
- **done** — every check in its row holds.

An open question written on a page — an `Open questions` bullet, an `Open:` or `⚠️ unverified`
line, an `Unknowns` bullet, a `Planning question:` line — fails the page. The epic's
`## Not yet specified` fog is not an open question; a pass that phrases a fog bullet sharply routes
it as a finding.

**A planning question** asks how the plan is cut. It is asked at the gate, never imported into
Decisions, and outlives its run as a `Planning question:` line. `spec-page-author` writes the line
on every scope the answer would re-cut, word for word as the gate asks it, and removes it once it
has written the user's answer.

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

The main session never fetches a page body and dispatches no agent itself. Its only Notion write is
the epic `Status`.

### Receipts

Every writer writes a receipt to the path its job names and returns only that path. A receipt is
eight lines or fewer:

- the pages it created, changed, superseded or moved, by ID;
- each new finding: its level, the pages it affects and the exact claim it blocks, marked `spike` or
  `stale` where it is one;
- each gate item, word for word: every `Draft` stub's name and domain statement, in `Order`, a
  planning question, a `Proposed` Glossary term, an epic line to replace, a call it made that no
  source supports;
- anything it couldn't do, and why.

## The gate

The user answers the wave report, [`briefs/gate.md`](./briefs/gate.md), in chat and in Notion.

- **The user's chat answers ride into the next run** as the workflow's `answers`, verbatim, to
  `spec-page-author`, which writes each planning answer, Glossary answer, outline change, approval
  and approved epic edit, and returns an answer that belongs to `decision-author` as a finding.
- **A comment a run applies is resolved, never replied to,** by the agent that writes its feedback,
  once the write is read back.
- **An epic line outside `Shape` changes only after the user says yes** to the exact change.

## Guardrails

- **User-invoked only.** `/spec` never calls `/architect`; what `/architect` wrote is input to the
  Shape pass.
- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **Write only this epic's planning pages:** its `Shape`, Scopes, Glossary rows and Decisions, and
  its tickets through `ticket-author`. Any other page changes only on the user's word.
- **Never delete.** A merged-away scope or a replaced decision is set `Superseded`.
- **Every writer reads back its own writes** — a page by fetching it again and checking it against
  its `pages` shape, a suggested edit with `notion-get-suggested-edit` — and the closing assess
  checks them; a write it doesn't see didn't happen.
