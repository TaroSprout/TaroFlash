# Plan and build

The shared tail of `/refactor` and `/build`. The head reads this file once it holds an approved
`<proposal>`, then runs the steps below. This folder holds no `SKILL.md` on purpose — nothing invokes
it except a head. Everything around the work — claiming, the PR, cleanup, how a stop reads — is
[`job`](../job/core.md)'s.

## What the head hands over

- **`<proposal>`**: the approved change, in the conversation's own terms.
- **`<base>`**: the ref the build starts from (→ [Start](../job/core.md#start)).
- **`<record-lines>`**: what the build record will hold: its kind, its title, and its `Done when`,
  `Delivers`, and `Reshapes` lines.
- **`<epic-url>`** (optional): the epic the change is one build of.

Pass each brief file in this folder to its subagent verbatim, filling only its placeholders. Add no
framing of your own, and never mention a later step to a subagent.

## Step 1 — Plan

Dispatch one subagent with [`plan.md`](./plan.md), filling `<proposal>`, `<base>`, and `<plan-path>`
with a new file path outside the repo. With an `<epic-url>`, dispatch [`plan-epic.md`](./plan-epic.md)
instead, filling that too. Read its summary and the plan file.

[Stop](../job/core.md#stops) with your own summary of the plan per
[`response-authoring`](../../rules/response-authoring.md), naming each choice its `What's to come`
section makes for a later build, then every new or changed user-facing string it needs with options
per [`CLAUDE.md`](../../../CLAUDE.md). The user approves the plan and the copy together.

## Step 2 — Build

1. **[Claim](../job/core.md#claim)** with `<record-lines>` and the areas the plan changes as its
   `Touches`.
2. **Build.** Orchestrate it across [helper agents](../job/core.md#helper-agents) from the plan file,
   handing each the approved copy, then validate the finished build. Commit per [`commit-authoring`](../../rules/commit-authoring.md).
3. **Run `node scripts/guards/run.ts`** and fix any failure per [`guards`](../../rules/guards.md).
4. **[Open the PR](../job/core.md#open-a-pr).** When `<proposal>` names work it leaves for later
   builds, add `--out-of-scope <path>` pointing at a file of those lines, one per line with why each
   waits.
5. **Start the [running link](../job/core.md#running-link).**

## Step 3 — Show it

[Stop](../job/core.md#stops) with what changed, the running link, the PR link, and what you need from
the user. Don't wait for CI. Each round of feedback goes
[onto the same PR](../job/core.md#open-a-pr), then stops again.

The job ends at [Close](../job/core.md#close).
