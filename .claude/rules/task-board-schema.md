---
lastUpdated: 2026-11-11T00:00:00Z
# Board vocabulary is dead weight in a code session — scoped so it loads only for board work.
# The board skills and the ticket-author agent name this file in their own body and read it; a
# glob on their paths would not fire, since invoking a skill never reads its file.
paths:
  - '.claude/rules/ticket-authoring.md'
---

# Task Board Schema

**The single source of truth for the board's shape** — data sources, the MCP server, and every field
with its option list. Skills and the authoring rule reference this file instead of re-listing
constants; change a field here once and every consumer follows.

- This file owns the **schema** (what fields exist, their options, their semantics).
- [`ticket-authoring.md`](./ticket-authoring.md) owns **authoring** (body sections, brevity, voice,
  which fields a stage fills).

> **The live board is the ultimate source of truth, not this file.** Option lists drift — a hardcoded
> vocabulary here once went stale and `Spike` was invisible for months. `notion-fetch` on a data-source
> URL returns the live options; check when a value seems not to fit, and fix this file. This is doubly
> true for **`Target`**, whose quarter options roll forward over time (see below).

## Data sources

- **MCP server**: `notion`.
- **Task Board** data source: `collection://3630953c-224c-8065-8864-000bb9fe7bad`
- **Epic Board** data source: `collection://2510953c-224c-80b7-9bb0-000b5384a47d`
- **Glossary** data source: `collection://3137454a-f81d-45f1-bc3b-b0b12cb9d28a` — one row per app
  term, owned by no epic (see [Glossary](#glossary)).
- **Default page templates** — pass the matching one on every `notion-create-pages`, always, so the
  page inherits that table's default icon + field defaults, never created without it:
  - Task Board: `template_id: 3af0953c224c800d984cf0b443d67d20`
  - Epic Board: `template_id: 3670953c224c80979c02dc784f83faec`
- **A templated create carries properties only, never `content`.** The template fills the body
  asynchronously — the page starts blank — so write the authored body with a follow-up
  `notion-update-page` `insert_content` once a fetch shows the template's content has landed.

**Field options, including `Status`'s, are editable with `notion-update-data-source`**
(`ALTER COLUMN "<field>" SET SELECT(...)` / `STATUS('<opt>':<color>:<group>, …)`). The statement
lists every option to keep — an omitted one is removed, and dropping an option nulls any page still
on it, so migrate first and verify with a row-level `WHERE id IN (…)` query; Notion's aggregate
`COUNT/GROUP BY` reads lag row writes.

**Deleting is the user's call.** `notion-delete-pages` exists (and `notion-restore-pages` undoes
it), but retire a row only on the user's explicit ask; `notion-move-pages` only re-parents.

**Read** with `notion-query-data-sources` + `notion-fetch` (page body — the query returns
properties only). The query's default `sql` mode can drop mentions, links, and formatting from text
values; use `mode: "rows"` before rewriting a rich-text property. **Create** with
`notion-create-pages`. **Update** with `notion-update-page`. Status and all field writes are plain
property writes — no transition step.

**Writes run async by default.** `notion-create-pages` and `notion-update-page` may return an
`async_task` instead of a result; wait on it with `notion-get-async-task` until it reports
`succeeded` before any read-back or dependent write — reading back while it is still running looks
exactly like a write that never landed.

**A create or update response is not proof the write landed — read it back
(→ [`CLAUDE.md`](../../CLAUDE.md)).**
`notion-create-pages` and `notion-update-page` echo what you sent even when the write never reached
the board or the page: a page created without its parent set to the Task Board data source still
returns `Status`/`Type`/`Epic` as if set, but they're ordinary page properties on a private page,
backing nothing the board's queries see. `notion-update-page`'s `update_content` op succeeds as
long as one operation matched — any `old_str` that matched nothing is reported only in the
response's `warnings`, which routinely happens when inline comment markup on the target page splits
a sentence into multiple text fragments that a plain-text match can't find. Treat every warning as a
failed edit. Before reporting any ticket created,
field written, or body edited, re-fetch it and read back what actually landed — for a property
write, re-query the data source for that page id; for a body edit, re-fetch the page and confirm
each intended change is present. An empty or unchanged read-back is the finding, not a replication-lag
or stale-tab explanation to write around — re-run the same query, or re-fetch the page, before
telling the user it landed or that their view is stale.

## Fields

### `Status` — a `status`-type field (grouped)

`On Hold` · `Backlog` · `Ready` · `In Progress` · `Blocked` ·
`Review` · `Duplicate` · `Won't Do` · `Done`. A plain property write — set it directly.

- **`Needs More Info` is retired** — do not set it, propose it, or query for it; a rule or skill
  citing it is stale.
- **`complete` group** = `Done` · `Won't Do` · `Duplicate`. A `Blocked By` blocker is cleared only
  when its status is in this group.
- **`On Hold` = hands-off** (user-owned), same as `Assignee = Me`.
- Lane ownership by stage: `/groom` pulls from `Backlog` and lands `Ready`; `/work` claims
  `Ready` → `In Progress` → `Review`. New tickets are `Backlog`.

### `Priority` — `select` (a ticket's urgency)

`⇞P0` · `↑P1` · `↓P2` · `⇟P3`. **The glyphs sort by codepoint, not urgency** —
`↑`(P1, U+2191) `↓`(P2, U+2193) `⇞`(P0, U+21DE) `⇟`(P3, U+21DF) — so a raw `ORDER BY "Priority"`
buries every P0 below P1/P2 and a null leaps to the top. Always rank with a `CASE`:

```sql
CASE "Priority" WHEN '⇞P0' THEN 0 WHEN '↑P1' THEN 1 WHEN '↓P2' THEN 2 WHEN '⇟P3' THEN 3 ELSE 4 END
```

### `Type` — `select`

`Bug` (broken) · `Task` (defined change) · `Story` (user-facing capability that groups its tech tasks, see [Stories](#stories)) · `Spike` (the deliverable
is a decision, not shipped code).

### `Target` — `select` (which release/quarter it ships in)

`MVP` · `Q3 '26` · `Q4 '26` · `Q1 '27` · `side`.

- **`MVP`** — launch scope: everything gating the first ship. Occupies the current quarter alongside a
  few pulled-in tickets; kept as its own value rather than folded into the current quarter.
- **`Q3 '26` / `Q4 '26` / `Q1 '27`** — **rolling quarter buckets**. `Q3 '26` is the current quarter.
  As the horizon advances, **add the next quarter's option** (`Q2 '27`, …) and retire quarters once
  empty — the option set here is a snapshot, the live board is authoritative.
- **`side`** — side / experimental work, orthogonal to the roadmap.

`Target`'s options are **not** alphabetical and won't sort by urgency; rank with a `CASE` that lists
`MVP` first, then quarters chronologically, unset last:

```sql
CASE "Target" WHEN 'MVP' THEN 0 WHEN 'Q3 ''26' THEN 1 WHEN 'Q4 ''26' THEN 2 WHEN 'Q1 ''27' THEN 3 ELSE 9 END
```

Priority and Target are **orthogonal axes** — Priority answers _in what order_, Target answers _which
quarter_. Every quarter spans P0→P3. How `/backlog` fills Target (theme-grouped, priority-driven
overflow) lives at → [`ticket-authoring`](ticket-authoring.md) and in the
[`backlog`](../skills/backlog/SKILL.md) skill.

### `Assignee` — `select` (which model works the ticket in `/work`)

`Me` · `Fable` · `Opus` · `Sonnet`.

- **`Me` = hands-off** — the user works it themselves; `/triage`, `/backlog`, and `/work` leave it
  alone (same meaning as `Status = On Hold`).
- **`Fable` is the user's to assign**, never an agent's pick. `/groom` sets `Opus` or `Sonnet` when a
  ticket reaches `Ready`.

### Relations & system fields

- **`Epic`** — relation to the Epic Board, **single** (limit 1).
- **`Blocked By`** / **`Blocks`** — a self-relation **reciprocal pair**: setting `Blocked By` on the
  dependent ticket fills `Blocks` on the blocker automatically. **Write only `Blocked By`.** Each holds
  a JSON array of page URLs, not statuses — judge takeability by reading the blockers' `Status` (see
  `complete` group above). Usage doctrine: → [`ticket-authoring`](ticket-authoring.md).
- **`Story`** / **`Tech tasks`** — a self-relation **reciprocal pair** linking a ticket to its one
  Story. **Write only `Story`**, on the ticket.
- **`Finished Date`** — `date`, set when work completes.
- **`ID`** — read-only `auto_increment`. **Never set it.** Tickets are referred to as `#<n>` /
  `TARO-<n>`.

## Stories

- **A Story is a Task Board row with `Type = Story`** whose `Tech tasks` are the tickets that build it.
- **A Story's `Assignee` is `Me`**, so `/work`, `/triage` and `/backlog` never claim it as a build
  ticket.
- **A Story's `Status` follows its tech tasks** — `Done` once every one is in the `complete` group,
  `In Progress` while any is `In Progress` or `Review`, else `Ready`.
- **A Story carries no decisions** — they live in its epic's `Decided so far`
  (→ [`ticket-authoring`](ticket-authoring.md#epics)).

## Epic Board

- **`Status`** (`status` type) is `Backlog` · `Planning` · `Ready` · `In Dev` · `Done`; `Planning`
  means its design is still being settled, `Ready` means every ticket is `Ready`.

### Glossary

- **`Term`** — title, the word as pages and copy use it.
- **`Meaning`** — text, one line, variants included.
- **`Aliases`** — text, a search record of every other name for the same thing; pages never use
  one.
- **`Status`** — `select`: `Proposed` · `Accepted` · `Retired`. Only the user sets `Accepted`.
- **`Replaced by`** / **`Replaces`** — self-relation pair for a renamed term; write only
  `Replaced by`, on the `Retired` row.
- **`Epics`**, **`Tickets`** — the pages that use the term, each reciprocal with that
  page's **`Glossary`**; write them from the Glossary side.
