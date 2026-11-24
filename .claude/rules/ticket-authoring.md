---
lastUpdated: 2026-11-24T00:00:00Z
# Board vocabulary is dead weight in a code session — scoped so it loads only for board work.
# The board skills and the ticket-author agent name this file in their own body and read it; a
# glob on their paths would not fire, since invoking a skill never reads its file.
paths:
  - '.claude/rules/task-board-schema.md'
---

# Ticket authoring

**Owns what a ticket looks like** — body shape, brevity, voice, and which stage fills each field.
`/triage` and `/groom` declare their own routing and lanes, never their own templates or voice
rules. If a body rule isn't here, it doesn't exist. The five shared writing principles live in
[`authoring`](./authoring.md) and are not restated below.

Applies whenever the user says "cut a ticket", "file that", "add that to the board", or when
out-of-scope work is found mid-task.

## Board constants

The board **schema** — data sources, the MCP server + default template (including the `template_id`
every `notion-create-pages` call passes, [`task-board-schema.md § Data sources`](./task-board-schema.md#data-sources)),
and every field with its option list and semantics — lives in
[`task-board-schema.md`](./task-board-schema.md). Read it for any data-source URL, field name, or
option value. This file owns only how those fields are **filled** when authoring: what a cut sets,
what each stage owns, and the two-axis Priority/Target doctrine below.

## Fields when cutting

| Field      | Value when cutting                                                                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| `Status`   | **`Backlog`**, always — a new ticket is un-triaged by definition                                                           |
| `Assignee` | **empty** — triage/groom set it (`Opus`/`Sonnet`) at `Ready`, never at cut                                                 |
| `Type`     | `Bug` broken · `Task` defined change · `Story` user-facing capability · `Spike` the deliverable is a decision, not shipped |
| `Priority` | **empty** at cut time — a `/backlog` decision. Set only when the user explicitly dictates one                              |
| `Target`   | **empty** at cut time — a `/backlog` decision, not a capture one                                                           |
| `Epic`     | match the Epic Board; if nothing fits, propose a new epic rather than force-fit                                            |

- Never write `Ready` — it asserts the ticket is executable, which is never true at capture time.
- Never write `On Hold` or `Assignee = Me` on a fresh ticket — that's the user's own hands-off marker.

**The classification fields have an owner: `/backlog`.** `Type`, `Epic`, `Target`, and `Priority` are
the portfolio pass's to set — it sees the whole Backlog at once and distributes them comparatively.
Capture leaves them empty (bar an obvious `Type`/`Epic` or a user-dictated value); `/backlog` fills
them; `/triage` and `/groom` fill only stragglers a sweep hasn't reached yet. Priority especially is
never a per-ticket call — it's a comparative call across the whole board, which only `/backlog` can see.

## Priority vs Target — two axes, don't collapse them

`Priority` answers **in what order** (urgency). `Target` answers **which quarter** it ships in. They
are orthogonal — every quarter spans `P0`→`P3`, so a quarter never collapses into a single priority
tier.

What each value means and the live quarter set are owned by
[`task-board-schema.md`](./task-board-schema.md) — read it, don't restate it here.

A ticket stays in its epic regardless of `Target` — the epic is the resurfacing anchor. `/backlog` fills `Target` **theme-grouped**: an epic's tickets stay together in one home
quarter, with **priority driving cross-quarter overflow** (P0/P1 in the home quarter, P2/P3 spilling
to the next), whole secondary/deferred epics pushed to the furthest planned quarter, and On-Hold
tickets defaulting there too. Leave `Target` empty at capture; `/backlog` sets it (see
[`backlog`](../skills/backlog/SKILL.md)).

## Body

The body is the Notion **page content**. Edit it with targeted `update_content` operations, not a
`replace_content` rewrite — and treat any `warnings` entry in the response as an edit that didn't
land (→ [`task-board-schema`](task-board-schema.md)). Use **bullets, not numbered lists**, for anything ordered — Notion
renumbers ordered lists and the churn shows up as noise in the page history.

**One section list. Each stage fills more of it — no stage invents sections.**

| Section                  | Owner      | Notes                                                        |
| ------------------------ | ---------- | ------------------------------------------------------------ |
| `## Product description` | cut        | 1–3 lines, product terms                                     |
| `## Scope`               | groom      | tech tasks under a Story only — see [Stories](#stories)      |
| `## Repro`               | cut        | bugs only                                                    |
| `## Acceptance criteria` | triage     | product-observable, one pass/fail each — see below           |
| `## Tech details`        | groom      | terse companion criteria — the encoding the ACs can't carry  |
| `## Consumer contract`   | groom      | new system or new consumer of one — see below                |
| `## Open questions`      | cut/triage | unresolved forks; groom settles each into an AC + deletes it |
| `## Blocked on`          | groom      | external facts only; omit if none                            |

**There is no `## Decisions` section.** A resolved decision is an acceptance criterion — product-observable, with any technical encoding on a companion `## Tech details` line.

A ticket carries only the sections that have content. Length tracks how much of the work is
**decision** rather than typing — a mechanical change gets six lines, a cross-cutting refactor earns
its ownership table and execution order.

### `## Acceptance criteria` — product-observable, one per line

Every AC is something you could watch pass or fail in the running product, in product terms — no
filepaths, symbols, or SQL. This is the list the reviewer checks off and the implementer builds to,
so keep it skimmable. The technical encoding each one rides on — the seam, mechanism, or reuse
pointer — lives on a companion line in `## Tech details`, not here.

Six gates on every AC, on top of [`authoring`](./authoring.md):

- **Readable without decoding.** No unexplained breakpoint values, code names, or shorthand a
  reader has to reverse-engineer to know what's being watched — say what changes, in words.
  - Bad: `Between 916px and its two-column breakpoint, the scrollbar sits beside the narrower column.`
  - Good: `Before the dashboard drops to two columns, the scrollbar sits beside the content column, not the full page.`
- **An enumerated failure set names its catch-all.** When ACs list the specific ways something can
  fail (parse errors, validation, rejected input), add one AC for the case that fits none of the
  named ones, with its own signed-off copy.
- **Independently failable.** "The menu shows the new option" can't fail separately from the feature
  existing — that's Product description as a checkbox. "Never-reviewed cards sort last" can. A
  rejected path counts too, as a negative: "no cross-session outbox is added".
- **One sentence.** A second sentence means it's two ACs, or padding.
- **No smuggled design.** Undecided behaviour is an `## Open questions` fork, not an AC.
- **No implementation.** An AC pins the _design_ decision (placement, host, copy, states, behaviour),
  never the _implementation_ (which composable, how it's wired) — that rides a companion line in
  `## Tech details`.
- **A decision that rules something out is carried by a negative AC** ("no fold layout is added").
- **A hedge routes, it never writes.** The ticket stays in `Backlog` for `/groom`; the fork never
  lands in the criterion.

The delete-test applies **per clause** here, not per line — a clause whose removal leaves no
criterion ambiguous or unfailable is cut.

> **Bloated** (a "Decisions" bullet restating an AC): _Optimistic advance stays; only the commit is
> gated — the card flies away instantly, tracked by a per-card pending/saved/failed status. Rejected:
> blocking the UI._
> **Lean** (the AC alone): _A rated card advances instantly and is recorded `pending`, with no saving
> state; it becomes durably reviewed only once its save confirms._

Written concrete as decisions resolve (mostly groom). At cut time, only acceptance the user dictates,
verbatim.

**The ticket's PR answers this list line for line** — every criterion ticked or crossed, in this
order, only a crossed one carrying a reason (`prepare-pr`'s `--acceptance`). Write each one so that
answer is possible: a criterion a reviewer can't mark pass or fail from the running product is the
one that comes back as prose.

### `## Tech details` — the companion encoding

A terse companion to the ACs: one checkbox line per AC that needs the technical detail its product
term can't carry — the seam, slot, composable, mechanism, reuse pointer, or the single file that _is_
the answer. Same delete-test. This is where implementation encoding lives, so the ACs stay pure
product language and skimmable. Omit the section when there's nothing technical to record.

- **A prior-art pointer states what to carry over and what to leave behind — never a bare "built
  from X."** Naming a reference is read as endorsing it whole, so any part of it that's stale, wrong,
  or the anti-pattern this ticket exists to replace has to be named as such in the same clause, not
  left to a separate "negative facts" bullet nobody's obligated to reach for. The same incompleteness
  shows up as a bug's unqualified **root cause** (confirmed for this failure, not for every path
  through the code) and as citing a reference implementation without its branch when it isn't yet on
  `master` — the implementer can't grep for what isn't merged.
  - Bad: `Built from src/components/AudioReaderPrototype.vue.`
  - Good: `Built from src/components/AudioReaderPrototype.vue (branch <name>) — reuse its pagination
arithmetic; do not carry over its per-word component measurement, the pattern this rebuild
replaces.`
- **An existing structure in an area the epic rebuilds is cited as a constraint only when the epic
  keeps it.** A table, constraint, label or function the epic replaces, or hasn't ruled on, is today's
  state — never a reason a line says "needs", "must" or "reuse".
- **A replaced or unruled structure the ticket touches is left as an open fork for `/groom`.**
- Money / auth / boundary claims: `CONFIRMED (verified against <source>)`, else `ASSUMED`.
- A filepath only when it's the _answer_ (a new file's home, a confirmed root-cause location), never
  a line number.
- **Never here** — grep finds it in seconds: exhaustive file lists, how the current code works,
  framework mechanics.

### `## Consumer contract` — the module's declared surface

- **A ticket that creates a new system, or adds a consumer of an existing one, carries this section
  before `Ready`.**
- **It has three lines: what callers provide, what they read back, and what they never see.**
- **The section is the module's declared export list** — the builder exports exactly what it names,
  and a consumer reads nothing else.
- **"Never see" names the internals by kind** — validation, parsing, planning, folds over the
  module's own types — so a consumer rebuilding one is a visible contract breach.

### `## Open questions` — unresolved forks awaiting groom

The forks a ticket hands to `/groom` — a taste call left open at cut, a design fork triage won't
settle — one line each, phrased as the question. Groom settles each into a concrete AC and **deletes
the section**; it never reaches a takeable ticket.

### Never restate a rule that auto-loads

`.claude/rules/*` load by path; CLAUDE.md is always on. Writing "use `data-testid`", "theming
tokens", "declarative schema then `db diff`", or "do not touch tests" into a body is pure noise.

Name a rule file **only** when the ticket departs from it, or when the ticket's area wouldn't
trigger it.

A restated rule is still noise when it wears a section heading: an `## Out of scope: tests stay
untouched` line is the "do not touch tests" rule in costume — delete it.

## Voice

- **Product description is product terms** — screens, flows, what the user experiences. No
  filepaths, symbols, function names, or SQL. Those live in the acceptance criteria.
- **Point, don't narrate.** `Reuse: UiDropdownButton, UiRadio; mirror grid-item.vue` — not a
  parenthetical explaining what each one is for. The implementer opens the file.
- **Plain, not flowery.** Short microcopy stays plain — avoid AI-flavoured flourishes and bare
  keyword lists alike.
- **Never resolve a taste decision at cut time.** Which icon, what an animation feels like, what the
  copy says, how a layout should look — record as open. `/groom` settles them with the user.
- New user-facing text → note that locale keys are needed (`src/locales/en-us.json`), see
  [`i18n`](./i18n.md).
- **Copy carries its signed-off wording.** → [`CLAUDE.md`](../../CLAUDE.md) — any new or changed
  user-facing string appears in the AC as its exact final wording. Reused copy is stated as reused
  (same wording, its own key — keys aren't shared across features). A ticket with undecided copy does
  not reach `Ready`.
- **Grooming asks for every string the ticket will need**, one question per line, three varied
  options each, before the ticket leaves `Backlog` for `Ready`. The build that picks the ticket up is
  unattended and cannot ask — a string the ticket didn't settle reaches the branch as a `COPY-TBD`
  that fails CI, so the cost of skipping the question is a red PR,
  not a guess.

## Stories

A Story's full body reaches every builder of its tech tasks as the brief's Story contract, so it
holds what those tasks share and each task holds only its own. What a Story is and that it carries
no decisions: → [`task-board-schema`](task-board-schema.md#stories).

- **A Story's body is `## Product description` then `## Contract`, nothing else.**
- **The Contract holds what two or more of its tech tasks need** — each published name with its
  unit and meaning, the rules every task obeys, the files each task owns, and what is out of scope.
- **A fact in the Contract appears on no tech task** — the task names it, never restates it.
- **Ownership gives each file one task, or tasks chained by `Blocked By`.**
- **A Contract that rests on another Story's names links that Story** instead of copying them.
- **Each tech task carries `## Scope` after its Product description** — `Owns:` its files,
  `Reads:` the Contract names it uses, `Leaves to:` neighbouring work as `<thing> → TARO-<n>`.
- **Editing a Story never removes its Contract** — reshape it, or move a line to the task it
  belongs to.

## Epics

An epic is the resurfacing anchor for an effort, and the only place effort-level state lives. These
sections live in the epic's Notion **page body**.

**Any create or update of an epic's page body appends below the template's default content, never
replacing it.** The Epic Board template seeds its own default body on every page it's applied to; a
`notion-create-pages` or `notion-update-page` write — `replace_content` included — that lands the
sections below in place of that seed wipes it off the page. Read the page back and confirm the
template's content is still present alongside the authored sections
(→ [`task-board-schema`](task-board-schema.md)).

```markdown
<one-line scope>

<tabs>
<tab>
Shape

<!-- how the whole feature hangs together -->
</tab>
<tab>
Mock

<!-- the mock's link and files, then a ### Values heading: pixel sizes, inks, durations, grouped by surface -->
</tab>
<tab>
Decided

<!-- one to-do per decision, the decision's prose only -->
</tab>
<tab>
Not specified

<!-- in-scope fog: questions you can tell are coming but can't phrase sharply yet -->
</tab>
<tab>
Graveyard

<!-- ruled beyond this epic's goal; never graduates back -->
</tab>
</tabs>
```

**Every section is a tab in the one tab view, in this order** — never a heading or toggle heading
outside it.

**The `Decided` tab** holds one to-do item per decision, its text the decision alone — no
question, options or rationale.

- **A checked item is approved; an unchecked one is proposed and waits on the user.**
- **Only the user checks an item.**
- **A decision that touches one Story still lands here,** never on the Story.

**The `Mock` tab** holds the mock's link and files, with every mock value under its `### Values`
heading; no other page restates a value.

**The epic body holds no index of tickets** — its `Tasks` relation lists them.

**The `Not specified` tab** — one bullet per fog patch, deliberately **coarser than a ticket**.
Question-shaped, not task-shaped ("moderation of board posts", not "add a hide button"). Say why
it's still fog where you know — that's the half that tells the next session what would sharpen it.

- **Ticket when** you can state the question precisely now — even if blocked, even if unanswerable.
- **Fog when** you can't phrase it that sharply. Don't pre-slice fog into ticket-sized pieces; one
  patch may graduate into three tickets, or none.
- **Graduating a patch deletes its bullet.** It now lives in exactly one place — its ticket. Skip
  this and the section becomes a stale second index that contradicts the board.
- Excludes what's already ticketed, already decided, or in the graveyard.

**The `Graveyard` tab** — work consciously ruled past this epic's goal, never to return. Scope, not sharpness, lands it
here. One line + why. If an existing ticket turns out to sit here, move it to `Won't Do` and leave
the line.

### New epics

Propose first, never create silently. Give a one-line scope, not a full spec. Create it from the
Epic Board's default template (`template_id` in [`task-board-schema.md`](./task-board-schema.md)).
**An icon is not optional and not templated in** — choose one and set it explicitly on creation,
then read the page back to confirm it landed (→ [`task-board-schema`](task-board-schema.md)); an epic created
without a confirmed icon is an incomplete create. A Task Board ticket needs none of this: its
template's `ticket` icon is the default and is applied automatically, with nothing to choose or
verify.

## Dependencies

When a ticket must land before another can start — most often after `/groom` splits one ticket into
several — record it on the Task Board's **`Blocked By`** self-relation, not as a line in the body. A
relation renders in Notion as a linked row, so what's actually takeable is visible without opening a
ticket.

`Blocked By` and **`Blocks`** are the two halves of one reciprocal pair: setting `Blocked By` on the
dependent ticket fills `Blocks` on the blocker automatically. **Write only `Blocked By`** — setting
both by hand duplicates the edge.

Each column holds a **JSON array of page URLs**, not statuses, so judging takeability is two steps:
read the `Blocked By` urls, then query the Task Board for those rows' `Status`. A blocker is cleared
when its `Status` is in the **`complete` group** — `Done`, `Won't Do`, or `Duplicate`.

A split that emits siblings with no dependency produces orphans: `/work` picks up step 3 of 5 with no way to know step 1 must land first.

## Batch work

For more than a couple of tickets at once, delegate to the `ticket-author` agent.
