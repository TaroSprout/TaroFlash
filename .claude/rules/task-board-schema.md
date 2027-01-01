---
lastUpdated: 2027-01-01T00:00:00Z
# Board vocabulary is dead weight in a code session — scoped so it loads only for board work.
paths:
  - '.claude/rules/epic-authoring.md'
---

# Task Board Schema

**The single source of truth for the board's shape** — data sources, the MCP server, and every field
with its option list. Skills and the authoring rule reference this file instead of re-listing
constants; change a field here once and every consumer follows.

- This file owns the **schema** (what fields exist, their options, their semantics).
- [`epic-authoring.md`](./epic-authoring.md) owns **authoring** (epic tabs, build records, which
  fields a build record fills).

> **The live board is the ultimate source of truth, not this file.** Option lists drift — a hardcoded
> vocabulary here once went stale and `Spike` was invisible for months. `notion-fetch` on a data-source
> URL returns the live options; check when a value seems not to fit, and fix this file.

## Data sources

- **MCP server**: `notion`.
- **Task Board** data source: `collection://3630953c-224c-8065-8864-000bb9fe7bad`
- **Epic Board** data source: `collection://2510953c-224c-80b7-9bb0-000b5384a47d`
- **Glossary** data source: `collection://3137454a-f81d-45f1-bc3b-b0b12cb9d28a` — one row per app
  term, owned by no epic (see [Glossary](#glossary)).
- **Chapters** page: `https://app.notion.com/p/4480953c224c81a9a506f01ffc0fb166` — where the game is
  heading, owned by no epic (→ [`epic-authoring`](./epic-authoring.md#chapters)).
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
failed edit. Before reporting any row created,
field written, or body edited, re-fetch it and read back what actually landed — for a property
write, re-query the data source for that page id; for a body edit, re-fetch the page and confirm
each intended change is present. An empty or unchanged read-back is the finding, not a replication-lag
or stale-tab explanation to write around — re-run the same query, or re-fetch the page, before
telling the user it landed or that their view is stale.

## Fields

Task Board rows are build records (→ [`epic-authoring`](./epic-authoring.md#build-records)).

### `Status` — a `status`-type field (grouped)

`On Hold` · `Backlog` · `Ready` · `In Progress` · `Blocked` · `Review` · `Duplicate` · `Won't Do` ·
`Done`. A plain property write — set it directly.

- **A build record only ever holds `In Progress`, `Review`, `Done`, or `Won't Do`;** the other
  options are legacy, never written.
- **`complete` group** = `Done` · `Won't Do` · `Duplicate`.

### Written fields

- **`Epic`** — relation to the Epic Board, **single** (limit 1); blank for a job with no epic.
- **`Kind`** — `select`: `Build` · `Refactor` · `Jam`, the skill that made the record.
- **`Touches`** — text, the areas of the app the work changes, comma-separated; other jobs read it to
  stay clear.
- **`PR`** — `url`, the build's pull request.
- **`Finished Date`** — `date`, the build's PR merge date.
- **`ID`** — read-only `auto_increment`. **Never set it.** A record is referred to as `TARO-<n>`.

### Legacy fields

- **Never write `Priority`, `Type`, `Target`, `Assignee`, `Blocked By`, `Blocks`, `Story`, or
  `Tech tasks`** — they belong to retired ticket cutting and stay only until the user deletes them.

## Epic Board

- **Never write or query the Epic Board's `Status`** — it is retired and stays only until the user
  deletes it.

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
