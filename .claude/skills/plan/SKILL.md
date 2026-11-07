---
name: plan
description: >-
  Plans an epic from whatever state it is in to groomable tickets that a builder can build with no
  decision of its own. Reconciles instead of running a fixed sequence: every run reads the epic, its
  architecture, spec, scopes, tickets and decisions, checks each against its done-when rules, works
  the earliest failing check with blind and current-shape subagents, and stops at one batched gate
  of the decisions that are the user's. Owns the Decisions database and the shape of every planning
  page. Read-only on source. Trigger on `/plan`, "plan this epic", "spec this epic", "how does this
  get built", "where is this epic at". `/plan` wins every spec or planning request; `/spec` and
  `/spec-old` are superseded. `/architect` stays a standalone design pass the user runs by hand;
  `/groom` still owns one ticket's insides and `Ready`.
argument-hint: '[<epic URL or ID> | <free text>] [--assess]'
arguments:
  - name: '[target]'
    description: An Epic Board URL or ID, or free text naming the epic. Omit to be asked.
  - name: '--assess'
    description: Report the state of every planning page and the next action, then stop. No passes, no writes.
allowed-tools: Read, Grep, Glob, Bash, Agent, mcp__notion__notion-fetch, mcp__notion__notion-search, mcp__notion__notion-query-data-sources, mcp__notion__notion-get-comments, mcp__notion__notion-create-pages, mcp__notion__notion-update-page, mcp__notion__notion-create-view, mcp__notion__notion-get-async-task, mcp__notion__notion-create-suggested-edit, mcp__notion__notion-get-suggested-edit
lastUpdated: 2026-11-07T00:00:00Z
---

# Plan

`/plan` takes an epic to the point where every ticket is groomable and no builder makes a decision
above internal level. An epic can start in any state — a one-line idea, an architecture, scopes in
any shape, tickets already groomed — so every run starts by assessing, never by assuming a stage.

```
assess every page → work the earliest failing check (passes run in parallel)
                  → route every finding to the layer that owns it
                  → repeat until only the user's decisions remain → ⛔ gate → stop
```

Agents do the discovery. The user decides Product, System and Seam decisions and approves pages.
Field names, options and data-source URLs live in
[`task-board-schema`](../../rules/task-board-schema.md); page bodies in [`pages`](./pages.md); each
pass and its subagent briefs in [`passes`](./passes.md).

## Args

- **Epic URL or ID** → fetch it and plan that epic.
- **Free text** → find the matching epic on the Epic Board; ask when two match or none does.
- **Nothing** → ask which epic.
- **`--assess`** → run Assess, print its report and the next action, and stop.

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

1. **Read everything.** The epic and its comments; its `Architecture`, `Spec`, Scopes (query on
   `Architecture` or `Spec`), tickets (query Tasks on `Epic`) and Decisions (query on `Epic`), each
   with its comments, resolved ones included.
2. **Give every page one state:**
   - **missing** — the layer has no page yet.
   - **old shape** — the body is not in the `pages` shape. Its content is input to the next pass,
     never trusted as done.
   - **failing** — name the check that fails.
   - **done** — every check in its row holds.
3. **Count the open questions written on pages** — a `Not yet specified` or `Open questions` bullet,
   an `Open:` or `⚠️ unverified` line, an `Unknowns` bullet. A page that holds one fails, whatever
   else it holds.
4. **Fold in comments first.** A comment that answers a decision is applied before any pass runs.
5. **Report** one table: layer, page, state, failing check, open questions on the page — under
   `--assess` only, with the next action, then stop. A full run keeps the table out of the gate.

On the first run that writes anything, set the epic's `Status` to `Planning` only when it is
`Backlog`; leave a later status as it is.

## Next action

- **Import before any other pass.** While a page holds an open question in its text that no Decisions row holds, run the import
  pass (→ [`passes`](./passes.md)) first, for every such page in one run.
- **Then work the earliest layer that has a failing page:** Epic, Architecture, Scopes, Spec, Tickets.
  A missing page is created by its layer's pass.
- **Order scopes by `Reads`.** A scope runs its part pass once every scope it reads holds a contract,
  stub or full. Scopes with no unmet `Reads` run their passes in parallel.
- **An Open decision blocks approval, never a pass.** A part pass runs on a scope an Open decision
  affects: it links the decision at the claim it blocks and leaves `Last pass` short of `Fixed point`.
  A page that an Open decision affects is never `Approved`.
- **When a Spike is Done,** apply its result: write it into the scopes it names, or open a Decision
  when the result fits none of the outcomes it listed.
- **Run until blocked.** Stop when every remaining action waits on an Open Product, System or Seam
  decision or on an approval, and every scope has had a part pass since it last changed. Then open the gate.

## Route every finding

A finding goes to the layer that owns its level, never to the page where it was found.

| Finding                                                                       | Goes to                                                                                                                  |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A state a member reaches that the epic does not settle                        | Product decision, `Epic` set                                                                                             |
| A verdict on an existing system                                               | System decision, `Epic` and `Architecture` set                                                                           |
| How the plan is cut: a new part, a split, a merge, which scope owns what      | A planning question at the gate, in chat; never a Decisions row                                                          |
| A question whose answer changes what a scope exposes, guarantees or reads     | Seam decision, `Owner scope` = the scope that produces the value, `Affects scopes` = the readers                         |
| A sub-part another scope also needs                                           | New Scope row with `Parent` and `Reads` set; it gets its own part pass                                                   |
| A word a page needs that the Glossary lacks, or a synonym of an existing term | A `Proposed` Glossary row, or an alias on the existing row; asked at the gate in chat                                    |
| How a part works inside                                                       | An Internal decision with `Affects scopes` set; `/groom` carries it into tickets                                         |
| A question the repo, its rules or the epic already answers                    | Answered on the page from that source; never a Decisions row or a Spike                                                  |
| A question only a device, a browser or the code can answer                    | A Spike ticket, cut at once by `ticket-author`, never a Decisions row; build tickets that need it get it in `Blocked By` |

Write a decision only when no row already holds it: query Decisions on `Epic` first.

## Gate

The gate is the user's to-do list in chat: only what has no Decisions row to review. Decisions are
reviewed in Notion, never listed here.

- **Open with the Notion line** — `N decisions wait in Notion`, linking the epic's Decisions view —
  then the count of chat items and the reply format: `Reply e.g. "1 a, 2 yes"`. No Assess table,
  no page states, no notes on how the run went.
- **Chat items, numbered:**
  - **Planning questions** — how the plan is cut. The situation in one sentence, lettered options
    `a)` `b)`, the run's pick marked, and in one clause the cost that separates them.
  - **`Proposed` Glossary terms** — the term, its one-line meaning, accept or rename.
  - **Epic edits** — the exact change, quoted, yes or no.
  - **Pages ready for `Approved`** — yes or no, each.
- **Product terms only.** No scope names, no skill vocabulary.
- **Only asks.** No edits the run will raise later, no list of what it does next.
- **The user answers decisions on their rows:** accepting the suggested edits and setting
  `Decided`, or setting `Revise` with a comment. Apply each `Decided` row to every page it affects;
  then assess again.
- **A row the user sets to `Revise`** is redrafted from the user's comment or edit as suggested edits
  and set back to `Open`. Work every `Revise` row before any pass.
- **Set `Approved` only on the user's word,** page by page.
- **Edit an epic line only after the user says yes** to the exact change.

## Change and staleness

- **A changed answer on a `Decided` row** is a suggested edit on its body, and the row goes back to
  `Open`. A `Ticketed` or `Shipped` row is never edited: set it `Superseded` and write a new row.
- **When a decision changes,** move every `Approved` page in its `Affects` fields back to `In Review`,
  with a comment that names the decision.
- **When an `Approved` scope's contract changes,** move every scope in its `Read by` and every ticket
  in its `Tickets` back to `In Review` the same way.

## Finish

- **Move a `Decided` decision to `Ticketed`** once every ticket in its `Affects tickets` links it at
  an AC or `## Tech details` line. A decision that rules something out is carried as a negative AC.
  A decision that no longer bears on a scope or ticket comes off that relation; the decision stands.
- **`Shipped` is `board-agent`'s,** set at `DONE` once every ticket a `Ticketed` decision affects is
  complete; `/plan` never sets it.
- When every ticket passes the decision check, list the tickets for `/groom`, in `Slice` order.
- When every ticket is `Ready` and no decision is Open, set the epic's `Status` to `Ready` only
  when it is `Planning`.

## Other skills

- **`/architect`** is user-invoked only, so `/plan` never calls it. A page it wrote is input: old
  shape until its parts are Scope rows.
- **`/groom`** owns a ticket's insides and `Ready`. `/plan` never sets a ticket `Ready`.
- **The `ticket-author` agent** is the only writer of tickets; `/plan` dispatches it.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **Write only this epic's planning pages:** its Architecture, Spec, Scopes and Decisions, and its
  tickets through `ticket-author`. Any other page changes only on the user's word.
- **Never delete.** A merged-away scope or a replaced decision is set `Superseded`.
- **Read back every Notion write** (→ [`task-board-schema`](../../rules/task-board-schema.md)).

## When NOT to invoke

- A single-file change — build it.
- One ticket's design — `/groom` it.
- User-invoked only.
