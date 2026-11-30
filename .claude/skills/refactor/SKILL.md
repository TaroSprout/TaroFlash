---
name: refactor
description: Find the single highest-value architectural refactor across a feature's full bounds, have a subagent plan it, then orchestrate the build across subagents and validate it. Stops for sign-off after the proposal and after the plan. Trigger on `/refactor <feature>`, "highest value refactor for X", "best refactor for X". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; this skill wins when the ask is one concrete refactor carried through to a build. User-invoked only.
disable-model-invocation: true
argument-hint: '<feature> [--base <branch>] [--here]'
arguments:
  - name: feature
    description: The feature whose full bounds get assessed.
  - name: --base
    description: Branch to cut the new branch from. Default `master`.
  - name: --here
    description: Build in the user's checkout instead of a fresh worktree.
lastUpdated: 2026-11-30T00:00:00Z
---

## Args

- **`<feature>`**: required. Scope is the feature's full bounds, not just the files named.
- **`--base <branch>`**: the new branch is cut from this branch. Default `master`.
- **`--here`**: build in the user's checkout. Without it, build in a new worktree and never touch the checkout.

## Step 1 — Propose

Survey `<feature>` across its full bounds. Name the single highest-value refactor from an architectural perspective. Size is irrelevant. Present it and stop for sign-off.

## Step 2 — Plan

Dispatch one subagent to plan the build of the signed-off refactor. Relay a summary of its plan. Stop for sign-off.

## Step 3 — Build

Cut a new branch off `--base`, in a new worktree unless `--here`. Orchestrate the build across subagents, then validate the finished build.
