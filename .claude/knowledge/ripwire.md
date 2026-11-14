---
lastUpdated: 2026-11-13T00:00:00Z
---

# ripwire

**Owns how this repo uses `ripwire`** — the local, offline code-map CLI behind orientation, source
lookups, doc recall, and the `--quality-delta` gate. No `paths:`: a lookup has no file to trigger on,
so the skills and agents that call it link here by name. Shared principles:
[`authoring`](../rules/authoring.md).

## Availability

- **`command -v ripwire` fails → skip every ripwire step and name the skip in your report** — never
  install it mid-run, never substitute a guessed result.
- **Never install ripwire's own skills or hooks** (`skills/install.sh`, `--hook`, `ripwire wrap`) —
  this repo's skills and agents are the only routing; ripwire's bundled set overlaps them.

## Lookups

- **Start a build with `ripwire . --pack-task="<the ticket's goal, in words>"`** before opening files
  — it names the touch points, their signatures, and the tests that reach them.
- **Answer a "where is X" or "what does X do" question with `ripwire . --for="<question>"`** before a
  `grep` plus whole-file reads.
- **Who calls a symbol, and what a change to it reaches, come from `--callers=SYM` and
  `--impact=SYM`**; one body comes from `--expand=SYM`, not a whole-file read.
- **Search `.claude/` docs with `ripwire .claude --recall="<question>"`** — a root of `.` skips
  dot-directories, so `ripwire . --recall` never sees the rules, skills, or agents.
- **A ripwire answer is a lookup, not a verification** — a fact that lands in a ticket, a decision, or
  a finding is confirmed by opening the file it points at
  (→ [`CLAUDE.md`](../../CLAUDE.md)'s cheaper-proxy rule).

## The `.vue` blind spot

- **Treat every caller count, `--impact` reach, `--dead-code` row, and `--test-gate` list as a floor**
  — ripwire indexes no `.vue` file, so a composable, store, or util used only by components shows
  fewer callers than it has, often zero.
  - Bad: `--callers=useOverlay` lists 24 `.ts` callers → reported as its full blast radius.
  - Good: the 24 plus `grep -rln 'useOverlay(' src --include='*.vue'` before scoping the change.
- **Never delete, rename, or narrow a symbol on a ripwire "no callers" answer alone** — `grep` the
  name across `src/**/*.vue` first.

## The quality gate

- **Run `ripwire . --quality-delta=<base>..HEAD` on committed work** — the range form compares two
  committed trees, so uncommitted edits are invisible to it; commit first.
- **Exit 2 means at least one row carries `gating="1"`, and every such row is fixed or named in the
  run's report with a one-line reason it isn't a defect** — rows without `gating="1"`, including every
  `origin="new-symbol"` row, never block.
- **A gating row in `tests/**`is`test-author`'s to fix\*\* — any other writer reports it and leaves
  the file alone.
- **Never accept a finding into a ledger** — no `--quality-ack`, `--quality-baseline`, or
  `--note-add`, and no `.ripwire_*` file is ever committed.
- **Edits go through the normal edit tools, never ripwire's edit verbs** (`--replace-symbol-body`,
  `--insert-*-symbol`, `--edit-plan`).

## Audits

- **Rank refactor candidates with `ripwire . --hotspots` (complexity × churn) and `ripwire . --clones`
  (duplicate bodies)** before proposing one by eye.
