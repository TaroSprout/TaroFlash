---
name: refactor
description: Find the single highest-value refactor across a feature's full bounds through one lens — architecture (default), shrink, extract, consolidate, or decouple — have a subagent plan it, then orchestrate the build across subagents and validate it. Stops for sign-off after the proposal and after the plan. Trigger on `/refactor <feature>`, "highest value refactor for X", "best refactor for X", "make X smaller", "what in X should be a shared module", "where is X's job done several ways", "untangle X from Y". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; this skill wins when the ask is one concrete refactor carried through to a build. User-invoked only.
disable-model-invocation: true
argument-hint: '<feature> [--lens architecture|shrink|extract|consolidate|decouple] [--base <branch>] [--here]'
arguments:
  - name: feature
    description: The feature whose full bounds get assessed.
  - name: --lens
    description: The question Step 1 asks of the feature. Default `architecture`.
  - name: --base
    description: Branch to cut the new branch from. Default `master`.
  - name: --here
    description: Build in the user's checkout instead of a fresh worktree.
lastUpdated: 2026-11-30T00:00:00Z
---

## Args

- **`<feature>`**: required. Scope is the feature's full bounds, not just the files named.
- **`--lens <lens>`**: one of the lenses in Step 1. Default `architecture`. Without the flag, an ask whose wording matches one lens's question ("make the shop smaller") uses that lens.
- **`--base <branch>`**: the new branch is cut from this branch. Default `master`.
- **`--here`**: build in the user's checkout. Without it, build in a new worktree and never touch the checkout.

## Step 1 — Propose

Survey `<feature>` through the lens. Name the single highest-value refactor that lens finds. The size of the change is irrelevant. Present it, naming the lens, and stop for sign-off.

| Lens           | Pick the change that…                                                                                                     | Survey                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `architecture` | most improves the feature's shape — boundaries, layering, data flow                                                       | the feature's full bounds                                                           |
| `shrink`       | removes the most files, lines, states, or layers of indirection with behaviour unchanged                                  | the feature's full bounds                                                           |
| `extract`      | moves a job the feature does that isn't specific to it into a shared composable, `ui-kit`/`layout-kit` primitive, or util | the feature's full bounds, then the whole codebase for a home and a second consumer |
| `consolidate`  | collapses the most separate implementations of one job — in this feature and elsewhere — into one                         | the whole codebase, for every implementation of each job the feature does           |
| `decouple`     | routes the feature's reach into another domain's internals through that domain's public surface                           | every import crossing the feature's bounds, in both directions                      |

- **`shrink`**: the proposal states the files and lines removed, marked as an estimate.
- **`extract`**: a candidate qualifies only with a second consumer today or an existing shared home it joins; the proposal names both.
- **`consolidate`**: the proposal lists every implementation by file and names the one that survives.

After sign-off, read `step-2.md` in this skill's directory and follow it. Never read it before sign-off.
