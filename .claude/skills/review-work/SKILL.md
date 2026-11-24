---
name: review-work
description: The code-review swarm `/work` runs before opening any PR — one review pass over a diff for a single concern (`--concern <name>`, e.g. `code-style`, `test-authoring`, `test-integrity`, `decision-conformance`, `boundary`, `quality-delta`) held against that concern's review lens with strong prejudice. A concern is a rule-family lens (every changed line held against a rule file), a semantic lens reasoning relationally (`test-integrity`, `decision-conformance`, `boundary`), or a measured lens reading `ripwire --quality-delta`'s gating rows (`quality-delta`). Report-only: it never edits or commits; the caller routes the fixes. `/work` § 4e fans out one `swarm-reviewer` per concern in the roster below over the integration branch; standalone it runs every concern over the current branch. Trigger on `/review-work`, "review the work", "harness review", "check code-style/test conformance". `/code-review` stays the separate, general correctness/bug-hunt tool — this swarm's lenses stay bounded to the roster below.
allowed-tools: Read, Grep, Glob, Bash
arguments:
  - name: --concern <name>
    description: The single concern to enforce — a row in the Concern roster (`code-style`, `test-authoring`, `test-integrity`, `decision-conformance`, `boundary`, `quality-delta`). Omit to run every roster row in sequence, for standalone human use.
  - name: --decisions <path>
    description: For `decision-conformance` only — the decisions file `/work` § 4e has `board-agent` write, holding every approved `Decided` item on the run's epics and the full body of every Story contract its tickets build. Without it the concern reports that it was skipped.
  - name: --base <ref>
    description: The ref to diff against for scope (default `master`). Everything the tree changed since `<ref>` is in scope.
argument-hint: '[--concern <name>] [--base <ref>] [--decisions <path>]'
lastUpdated: 2026-11-19T00:00:00Z
---

## What this skill does

One review pass over a diff for **one concern** — a review lens named by `--concern` — holding the
changed set against that lens's rule family with strong prejudice. A **rule-family lens**
(`code-style`, `test-authoring`) holds every changed line against a rule file,
per-line. A **semantic lens** (`test-integrity`) reasons about the changed set relationally instead —
it's how this swarm catches a conflict that only exists once two branches merge, which no per-line
pass over either branch alone could see. A **measured lens** (`quality-delta`) judges nothing by eye — it reports the gating rows
`ripwire` measured across the whole diff. **Report-only** — each finding names its location, the
rule and gate it fails, and the concrete change; the skill never edits, never commits, never opens a PR. The caller routes the fixes.

`/work` § 4e fans out one [`swarm-reviewer`](../../agents/swarm-reviewer.md) per concern in the roster
below, all over the **integration branch** — one diff carrying every landed branch — after the
live-review round closes and before any PR opens. Each reviewer runs this skill with one `--concern`,
so the swarm scales with the roster, not the branch count. The orchestrator attributes each finding
to the branch that owns it and routes the fix (§ 4d). Standalone, with no `--concern`, this runs
**every** roster row in sequence over the current branch against `master` and prints the same report
for a human to act on.

**This swarm stays bounded.** `/code-review` is the separate, general tool for correctness and reuse
bugs; this swarm only ever runs the lenses in the roster below — `test-integrity` and
`decision-conformance` reason relationally rather than line-by-line, but neither grows into a general
bug hunt. A finding outside every roster lens is still out of scope — note it in one line and move on.

## Concern roster

Each row is one concern: a review lens, the rule family it loads, the paths it's in scope for, and
the model it runs on. `--concern <name>` picks one row. Adding a concern is one row here pointing at
a rule file — no new agent, no change to `/work` § 4e.

| `--concern`            | Lens        | Rule family — read in full before judging                                                                                                  | In-scope changed paths                                                                         | Model  |
| ---------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------ |
| `code-style`           | rule-family | [`code-style`](../../rules/code-style.md) + all six spokes: `phases`, `nesting`, `responsibility`, `variants`, `reactivity`, `signatures`  | `src/**/*.{ts,vue}`                                                                            | sonnet |
| `test-authoring`       | rule-family | [`test-authoring`](../../rules/test-authoring.md); for `ios/App/AppTests/**`, its [`ios`](../../rules/test-authoring/ios.md) spoke instead | `tests/**`, `supabase/functions/**/*.test.ts`, `ios/App/AppTests/**`                           | sonnet |
| `test-integrity`       | semantic    | [`test-authoring/integrity`](../../rules/test-authoring/integrity.md) + the [`ios`](../../rules/test-authoring/ios.md) spoke               | `tests/**`, `supabase/functions/**/*.test.ts`, `ios/App/AppTests/**`, `ios/App/App/**/*.swift` | opus   |
| `decision-conformance` | semantic    | the `--decisions` file: every approved `Decided` item on the run's epics, plus each ticket's Story contract                                | `src/**`, `supabase/**`, `ios/**`                                                              | opus   |
| `boundary`             | semantic    | the changed consumer code against the public entry of every module it imports, plus the `--decisions` file's Consumer contracts when given | `src/**`, `supabase/**`, `shared/**`                                                           | opus   |
| `quality-delta`        | measured    | [`ripwire`](../../knowledge/ripwire.md) — its `## The quality gate` and `## The .vue blind spot` clusters                                  | every changed path ripwire indexes — `.vue` files are outside it                               | sonnet |

## Strong prejudice

- **The burden is on the code to pass, not on the reviewer to prove a fail.** A line that isn't
  clearly conformant is a finding.
- **No finding is softened into a suggestion.** Each is a required change with an exact edit, so a
  builder can apply it cold without re-deriving the rule.
- **Prior sign-off doesn't launder a violation.** Don't spare a finding because an earlier round
  touched that line.

## Step 1 — Scope the diff to the concern

Capture both committed and uncommitted changes against the base (`--base`, default `master`):

- `git diff <base>...HEAD --name-only`
- `git status --short`

Keep only the files in the named concern's **In-scope changed paths** (Concern roster) — the other
concern's paths are another reviewer's job this run. Only **added or modified** lines are in scope — a
pre-existing violation the diff never touched is not this run's job. **`test-integrity`, a relational concern, reads the full changed test files** (not
just the changed lines) to compare them against each other — still only files the diff touched, never
the pre-existing suite. A changed `ios/App/App/**/*.swift` source puts the producer shapes it emits
in scope for that concern: read it with the TS parser that consumes each shape and that parser's
test, even when neither changed — contract drift only shows from the side that didn't move.

Running every concern (no `--concern`): repeat Steps 1–4 once per roster row, and print one report
section per concern.

## Step 2 — Load the gate list, don't review from memory

Read the named concern's rule family in full before judging anything — it is the checklist, and it
changes. The roster names exactly what to read: the rule and every spoke listed in its row.

## Step 3 — Review each changed hunk

For each in-scope file, read the diff plus enough surrounding code to judge each line at its own
altitude. Hold every changed line against the concern's rule family:

- **`code-style`** — each of the six spokes against the shape of every changed function.
- **`test-authoring`** — the decidable per-line gates: blackbox querying (`data-testid` only, never
  tag/class/role/text), the awaiting rules, the whole `## Reject` list (a `tests/browser/` file that uses no browser-only
  API included), and hand-assigning upstream
  state instead of triggering it. Not the "accuses the source first" procedure — that's a workflow,
  not a per-line gate.
  For a Swift file under `ios/App/AppTests/**`, the `ios` spoke's decidable gates replace the
  Vitest ones: the import set, no `project.pbxproj` edit to add a file, pure types tested blackbox
  without a plugin or `WKWebView`, no faked bridge, a NaN/Infinity test on every serializing path,
  and the TS-required shape asserted on every Swift producer.
- **`test-integrity`** — read the full changed test files together, not line by line: a contradictory
  expected value for the same behavior/path across two changed tests, an assertion that contradicts
  the source's actual contract, an assertion that can't fail, or overlapping/duplicate coverage the
  batch introduced across files — Swift tests under `ios/App/AppTests/**` included. For Swift, also
  the spoke's `## iOS tests` lenses: a test whose label doesn't match the path it runs, an assertion
  on a path that raises an Objective-C exception, and a Swift producer shape drifting from the TS
  parser that consumes it.

- **`quality-delta`** — run `ripwire . --quality-delta=<base>..HEAD` and report every `gating="1"`
  row as a finding: its `kind`, `members` or `sym`, and `p=` location, with the required edit
  (extract the shared helper, split the function, reuse the existing helper the row names). Rows
  without `gating="1"` aren't findings. A missing binary is reported as `skipped`, never `clean`.

- **`boundary`** — for each changed file that imports another module, flag code that validates,
  parses, folds over or plans over that module's domain types: logic living outside its owner.
  Required: move it behind the owning module's public entry, or report the surface gap
  (`module X's surface is missing Y`) when the module doesn't export it yet. A consumer that only
  supplies data and reads results passes.

- **`decision-conformance`** — read the decisions file, then the whole diff against it: a change that
  contradicts a decision or a Story contract, a decision or contract term touching the run's tickets
  that the diff never carries out, and anything the diff adds that either rules out. Quote the
  decision or contract line in each finding.

A single line can fail more than one gate in a concern; report each failure, not just the first.

## Step 4 — Report

Lead with the verdict, then the findings grouped by file. Every finding is self-contained — a builder
receives it with no other context, and reports stay **branch-agnostic**: name the file (or, for a
`test-integrity` cross-test conflict, **both files**, the contradiction, and the required edit) and
the quoted offender, never a branch. The orchestrator maps each finding to its owning branch.

```markdown
## review-work (code-style) — <N> findings across <M> files

<!-- or: ## review-work (code-style) — clean -->

### src/composables/deck/selection.ts

- **L42 · code-style / nesting** — `if (deck) { for (const card of cards) { if (card.due) …` nests
  three levels. Required: invert to `if (!deck) return` and filter `cards` before the loop.
```

- **Head the report with the concern**, so a swarm's reports don't blur together.
- **`clean` is an explicit verdict**, not silence — the caller keys off it to proceed to PRs.
- One line per finding: `L<line> · <rule> / <gate>` — the quoted offender — **Required:** the exact
  edit. No prose paragraphs, no rationale beyond naming the gate.
- Order findings within a file top-to-bottom by line.
- A correctness bug noticed in passing goes under a final `### Out of scope (not enforced here)`
  section, one line each — never mixed into the findings the caller will route as conformance fixes.
