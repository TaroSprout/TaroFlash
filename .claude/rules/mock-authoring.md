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

**Mock on these five sizes and no others:**

| Screen               | Size     |
| -------------------- | -------- |
| Desktop              | 1440×900 |
| Duo landscape (open) | 951×669  |
| Duo portrait (open)  | 669×951  |
| Duo closed           | 466×678  |
| Mobile               | 390×844  |

## Layout

- **Lay out a section's mocks as a grid: one column per moment, its screen sizes stacked in rows.**
- **Never nest a section inside another** — its label covers the names of the mocks inside it.
- **Name each mock by its screen size, then its moment** (`Duo closed / Filling slots`) — Figma cuts
  long names off at the end, so the part that differs goes first.
- **Arrange every full column the same way**, so each size is always in the same place:

  | Row | Mocks                    |
  | --- | ------------------------ |
  | 1   | Desktop                  |
  | 2   | Duo landscape            |
  | 3   | Duo portrait, Duo closed |
  | 4   | Mobile                   |

- **In a column missing some sizes, pair two mocks on a row only when they're next to each other in
  that order and both fit the column's existing width.**
- **Leave 80px between mocks in a column, and three times that, 240px, between columns.** The gap alone
  divides the columns — no background or box behind them.
- **Leave 160px between the section's edge and its mocks.**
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
- **In portrait, keep the fixtures in the top-right corner, below the 82px the system status takes.**
- **Centre the content in the space beside the sidebar**, not across the whole screen.

## Mobile

- **Leave the iPhone's status bar off every session mock** — sessions hide it. Draw only the camera
  cutout, 126×37 and 11px from the top, and keep text and controls clear of it.

## Building

- **Create a mock's frame in its final spot first, then build inside it in small visible steps.**
- **Fill every text layer with a real, plausible string** — who signs off copy is in
  [`CLAUDE.md`](../../CLAUDE.md).
