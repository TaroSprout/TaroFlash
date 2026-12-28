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

## Screen sizes

**Mock on these four sizes and no others:**

| Screen                 | Size     |
| ---------------------- | -------- |
| Desktop                | 1440×900 |
| Duo open, in landscape | 951×669  |
| Duo closed             | 466×678  |
| Mobile                 | 390×844  |

## Layout

- **Lay out a section's mocks as a grid: one row per screen size, one column per variant.**
- **Order the rows desktop, Duo open, Duo closed, mobile, from top to bottom.**
- **Order the columns left to right by when their moment happens in the game.**
- **Order columns that share a moment, or have no clear order, widest first.**
- **Make each column as wide as its widest mock.**
- **Align every mock to the left edge of its column.**
- **Make each section exactly as tall as its content.**
- **Never add a label above a mock** — Figma already shows the frame's name there, and the two clash.

## iPhone Duo

- **Consider the Duo in every screen's design, and say where each fixture goes on it.** A fixture is
  UI that stays put on the screen, like the pause button or the currency counts.
- **Move the fixtures into the Duo's sidebar whenever it shows** — the strip down the right side that
  holds the system status. It shows when the Duo is closed or open in landscape, not open in portrait.
- **Draw the sidebar 84px wide, with the system status at its top**: 152px tall when closed, 98px when
  open. Fixtures go below the status.
- **Centre the content in the space beside the sidebar**, not across the whole screen.

## Building

- **Create a mock's frame in its final spot first, then build inside it in small visible steps.**
- **Fill every text layer with a real, plausible string** — who signs off copy is in
  [`CLAUDE.md`](../../CLAUDE.md).
