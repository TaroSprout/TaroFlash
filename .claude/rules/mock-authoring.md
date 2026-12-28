---
lastUpdated: 2026-12-28T00:00:00Z
# Mocks live in Figma, so no repo path triggers this — scoped so it loads only for card art.
paths:
  - '.claude/knowledge/powerup-card-art.md'
---

# Mock authoring

**Owns how mocks are laid out and built in Figma.** Read by name before making or changing a mock.
What a card looks like: [`powerup-card-art`](../knowledge/powerup-card-art.md). How an epic records
its mocks: [`epic-authoring`](./epic-authoring.md#tabs). Shared principles:
[`authoring`](./authoring.md).

## Layout

- **Lay out a section's mocks as a grid: one row per screen size, one column per variant.**
- **Order the rows desktop, tablet, mobile, from top to bottom.**
- **Make each column as wide as its widest mock.**
- **Align every mock to the left edge of its column.**
- **Make each section exactly as tall as its content.**

## Building

- **Create a mock's frame in its final spot first, then build inside it in small visible steps.**
- **Fill every text layer with a real, plausible string** — who signs off copy is in
  [`CLAUDE.md`](../../CLAUDE.md).
