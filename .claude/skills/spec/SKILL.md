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
spec-wave workflow, call 1: answers → assess → plan.md
main session: print the plan
spec-wave workflow, call 2 (resumed): prepare → passes → file → check → gate.md
main session: read gate.md → ⛔ wave report → stop
```

Notion holds the state, and agents do the reading and the writing. The user decides Product and
System decisions, accepts `Shape` and approves scopes. Field names, options and data-source URLs live in
[`task-board-schema`](../../rules/task-board-schema.md); page bodies in [`pages`](./pages.md); each
pass's briefs and compare steps in [`passes`](./passes.md).

## Claims and owners

A plan is a set of claims. A claim is one fact about what a member sees, or about what a part
exposes, guarantees or reads. Each claim has one owner page, and the user approves claims, not
wording. Every writer and every check in `/spec` applies this section; the rest of the skill builds
on it.

### Who owns what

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

- **A claim is written on its owner only.** Any other page that needs it mentions the owner's page.
  A line that restates another page's claim is cut. A page never lists what a relation already
  holds.
- **A fact about a part is read from its owner,** in full, never from a page that reads the part.
- **A settled owner wins.** A `Decided` or later page is the source of truth; a page that
  contradicts it is fixed, never the owner.
- **Two settled pages that state one fact differently are a contradiction.** The fact is written
  nowhere until a System decision settles it (→ § Route every finding).

### Approved and derived text

**Approved text** is what the user reviews: the epic's `## Shape`, a scope's `## Contract`
(`Types and fields` included) and a decision's `### Decision`. **Derived text** is everything else
on a planning page: a scope's summary, `Today`, `Build notes` and file map; a decision's question,
`Today` and `### Options`. An outline stub's domain statement is approved at the gate, as part of
the outline list.

### The write test

Every writer runs it before every write to a planning page, on the text that write adds or changes:

1. **Name what a member would see, or a builder would build, differently.** When it can name
   nothing — a reword, a style fix, a `pages` rule the line predates — it writes nothing. A no-op
   edit costs the user a review and moves the plan nowhere.
2. **A line that restates another page's claim is cut,** and the page mentions the owner instead.
3. **Derived text is a direct write that keeps `Status`.** So is a page's first draft, a build note,
   a domain statement on a `Queued` stub, and writing a `Decided` decision's outcome into a
   contract: the user approved that claim on its owner.
4. **Approved text changes by Notion suggested edit,** one per changed passage
   (`notion-create-suggested-edit`), never a direct write. The user sees the old text struck
   through beside the new; accepting collapses it to the new.
   - **A scope or a decision returns to `Open`** in the same step, and the write leaves a comment
     on the changed line that quotes it and says, in one sentence, what is now different.
   - **`Shape` has no status;** accepting its suggested edit is the approval, so its first draft
     is a suggested edit too.
   - **A `Ticketed` or `Shipped` decision, or a `Shipped` scope, is never edited:** set it
     `Superseded` and write a new page.

The `pages` rules bind the text a write adds or changes, never the lines around it. A settled line
that breaks one stays as it is; only a missing section makes a page old shape.

### When approved text changes

- **When a decision changes,** every `Decided` or `Ticketed` scope in its `Affects` fields moves back
  to `Open`, with a comment that names the decision.
- **When a `Decided` or `Ticketed` scope's contract changes,** every scope in its `Read by` moves
  back to `Open`, and every ticket in its `Tickets` back to `In Review`, the same way.
- **When a planning answer or a `Decided` decision contradicts `Shape`,** `spec-page-author` proposes
  the fix as a suggested edit.

## Args

- **Epic URL or ID** → plan that epic.
- **Free text** → search the Epic Board for it; ask when two match or none does.
- **Nothing** → ask which epic.
- **`--assess`** → run `spec-assessor` alone, print its pages table and the wave it would run, and
  stop.

## Who does what

The main session coordinates. It never fetches a page body, and it reads only the wave's
`plan.md` and `gate.md`. The [`spec-wave`](../../workflows/spec-wave.js) workflow runs every agent below; the main
session dispatches none of them itself.

| Piece                                                                                                             | Owner                                                              | Model   |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------- |
| Read every page and comment, check each against the layer rules, write `state.md`, list the wave, write `plan.md` | [`spec-assessor`](../../agents/spec-assessor.md)                   | Sonnet  |
| Run the wave: dispatch, cap, sequence, file                                                                       | [`spec-wave`](../../workflows/spec-wave.js) workflow               | —       |
| Start the wave, print the plan and the wave report, carry the user's answers to the next run                      | main session                                                       | —       |
| Decisions rows and the `Waiting on <mention>` lines that point at them; import, fold, revise                      | [`decision-author`](../../agents/decision-author.md)               | Opus    |
| The epic's `Shape`, Scope pages, Glossary rows; compare reports, apply decisions, staleness                       | [`spec-page-author`](../../agents/spec-page-author.md)             | Opus    |
| Current-shape report                                                                                              | `general-purpose`, briefed from [`briefs/`](./briefs/README.md)    | Sonnet  |
| Blind design, blind product reader, tracer, decision check                                                        | `general-purpose`, briefed from [`briefs/`](./briefs/README.md)    | Opus    |
| Tickets and spikes                                                                                                | [`ticket-author`](../../agents/ticket-author.md)                   | its own |
| Compose the wave report, `gate.md`, from the receipts and both state files                                        | `general-purpose`, briefed by [`briefs/gate.md`](./briefs/gate.md) | Sonnet  |

## Run

1. **Make a run folder** in this session's scratchpad directory. Every report and receipt goes
   there as a file, and agents pass each other its path, never its contents.
2. **Plan the wave.** Call `Workflow` with `name: "spec-wave"` and
   `args: { epicUrl, runFolder, answers, stopAfter: "assess" }` — `answers` is the user's reply to
   the last wave report, verbatim, or omitted. Invoking `/spec` is the user's opt-in to this
   workflow. This call runs:
   - **Answers** — `spec-page-author` writes the user's answers.
   - **Assess** — `spec-assessor` writes `state.md`, `scopes.md` and `plan.md` (→ § Plan) and
     returns the wave's list per § Next action. The list is fixed for the run: a receipt never adds
     a pass to it, and neither does a decision the user settles while the run is going.
3. **Print the plan.** Read `plan.md` and print it as it stands, then go straight to step 4 — the
   plan is a heads-up, never a question.
4. **Run the wave.** Call `Workflow` again with the `scriptPath` and `Run ID` the first call
   returned, as `resumeFromRunId`, and the same `args` without `stopAfter`. Answers and Assess
   replay from cache; the rest runs, in order:
   - **Prepare** — the active scope set `Open` when it was `Queued`; folds, revises and imports;
     then applies and spike results.
   - **Passes** — each pass's report agents, then the writer that compares them, per
     [`passes`](./passes.md).
   - **File** — every finding in every receipt is routed per § Route every finding: one
     `decision-author` job and one `ticket-author` job, then one `spec-page-author` job for Glossary
     rows, `Planning question:` lines and spike links. Filing records a finding; the work it
     creates waits for the next wave.
   - **Check** — `spec-assessor` writes `state-end.md`. A write it doesn't see didn't happen.
   - **Report** — the report composer writes `gate.md` per § Wave report.
5. **Say nothing while it runs.** No line per finished agent; the workflow's progress view is the
   user's.
6. **When it returns, read `gate.md`** — and nothing else from the run folder — print it as it
   stands, and stop. The run never starts a second wave.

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
  imports every such page in one job. Each contradiction the assessor reports rides in that job
  as a new finding (→ § Claims and owners).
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
  `Decided` or later. The active scope gets a part pass when it has changed since its last pass.
  Every other scope gets no pass and stays `Queued`, untouched, whatever its findings.
- **The active scope is `Open` while it is worked.** When the active scope is `Queued`, the wave's
  first page job sets it `Open`, so the board shows which scope is in focus.
- **The active scope reads its neighbours as they stand:** a `Decided` scope's contract, a
  `Queued` scope's domain statement. A neighbour's missing contract never holds the active scope.
- **An Open decision on the active scope blocks its approval, never its own pass.** The decision is
  linked at the claim it blocks, and `Last pass` stays short of `Fixed point`. A page that an Open
  decision affects is never `Decided`.
- **A reopened scope becomes the active scope again** when it is earliest in `Order` (→ § When
  approved text changes).
- **Ticket layer:** the tracer pass, once every scope is `Decided`.
- **When a Spike is Done,** `spec-page-author` writes its result into the scopes it names.
- **A wave with nothing on its list** goes straight to § Wave report: every remaining action waits on the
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
| Two `Decided` or later pages that state one fact differently                  | `decision-author`: System decision, `Affects scopes` = both pages, both lines quoted                                                                        |
| A question the repo, its rules or the epic already answers                    | Answered on the page from that source, by whoever writes that page; never a Decisions row or a Spike                                                        |
| A question only a device, a browser or the code can answer                    | `ticket-author`: a Spike, cut at once (→ [`passes`](./passes.md) § Spike); build tickets that need it get it in `Blocked By`                                |

## Plan

`spec-assessor` writes `plan.md` at the start of every run, from the wave list it returns. The main
session prints it before the wave runs. Under 120 words, in this order:

1. **Where the epic is:** the epic, linked, and its phase in plain words — writing the Shape,
   outlining, working one scope, or cutting tickets.
2. **In focus:** the active scope, linked, with the status move the wave makes on it
   (`Queued → Open`, `Revise → Open`), or `none` outside the Focus phase.
3. **This wave will:** one line per kind of job, counted, naming the pages — e.g. `apply 9 decided
decisions to SCOPE-1, 2, 4, 7, 11, 15`, `write your comments on SCOPE-9, SCOPE-11, DEC-122`,
   `run a design pass on SCOPE-11`.
4. **Not this wave:** one line naming what waits on the user, e.g. `SCOPE-12 starts once you
approve SCOPE-11`.

## Wave report

`gate.md` is the wave report the main session prints at the end of a run: where the epic stands,
what changed, then what the user owes. Under 250 words. Every line comes from a receipt or the two
state files; nothing is invented.

1. **Working on** — the active scope, linked, its status, and the decisions or questions holding
   its approval, linked. Then **Next** — the scope that becomes active after it, linked, and what
   it waits on. Outside the Focus phase, the phase and what ends it.
2. **Changed** — one line per page the wave wrote, linked: its status move, when it moved
   (`Revise → Open`), and what changed in under 12 words. Group a kind of write that touched many
   pages into one line (`Applied DEC-98, 99, 109 to SCOPE-1, 2, 4`). A run that wrote nothing says
   `Nothing changed` and why, in one clause.
3. **Your turn** — `N decisions and M suggested edits wait in Notion`, linking the epic's
   Decisions view and every page holding a suggested edit. When the open count (Open Product and
   System decisions plus `Planning question:` lines) grew from `state.md` to `state-end.md`, one
   clause says so. Then the reply format, `Reply e.g. "1 a, 2 yes"`, and at most 3 numbered asks,
   in this order:
   - **The outline** — in the Outline phase only, and as the only ask: each part's name and domain
     statement, in `Order`, then approve as a list, or name what to add, merge, split or rename.
   - **Planning questions** — the situation in one sentence, lettered options `a)` `b)`, the run's
     pick marked, and in one clause the cost that separates them.
   - **`Proposed` Glossary terms** — the term, its one-line meaning, accept or rename.
   - **Epic edits** that are not suggested edits — the exact change, quoted, yes or no.
   - **The active scope, ready for `Decided`** — yes or no.
   - **Calls an agent made that no source supports** — quoted, so the user can overrule them.

   Asks past the third wait for the next report; the pages they come from keep them. Agent calls
   past the third collapse into one line: `K more agent calls without a source`, linking the pages
   whose build notes hold them.

- **A suggested edit is reviewed in Notion, never asked in chat.**
- **Decisions are reviewed on their rows, never listed as asks.**
- **Asks use product terms.** Scope and decision names appear only as links in Working on,
  Changed and the Notion line.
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
