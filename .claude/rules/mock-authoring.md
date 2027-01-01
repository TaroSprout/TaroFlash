---
lastUpdated: 2027-01-01T00:00:00Z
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

## The pages

- **Put each game mock on the Figma file's page for its subject:**

  | Page                | Holds                                                              |
  | ------------------- | ------------------------------------------------------------------ |
  | `Game – Shared`     | Card art, and the parts more than one page uses                    |
  | `Game – Pouch menu` | The pouch menu                                                     |
  | `Game – Table`      | The table, the boxes, and the books                                |
  | `Game – Session`    | Every step of a session, from the deal to the shop, and its trials |

- **Put sections that belong together in one group, 200px apart, and leave 1600px between groups** —
  the space alone tells the groups apart.

## Ready for dev

- **A mock is settled only when its frame, or the section holding it, is marked `Ready for dev` in
  Figma.** Any other mock is still changing, and nothing is built from it.
- **A piece of a marked mock that a bullet under the `Mock` heading of an epic's
  [`Fog`](./epic-authoring.md#tabs) names is not settled**: treat it as a mock that isn't
  `Ready for dev`, and the rest as settled.
- **Read the status with the Figma `use_figma` tool**: `node.devStatus?.type === 'READY_FOR_DEV'`.
- **Only the user sets or clears it.**
- **Only the user says which pieces aren't ready, and when one is finished.**

## Status bar

- **Leave the system status bar off every mock** — the whole game hides it. Draw only the camera
  cutout, and keep text and controls clear of it:

  | Screen     | Camera cutout                            |
  | ---------- | ---------------------------------------- |
  | Mobile     | 126×37, centred, 11px from the top       |
  | Duo closed | 37×37, in the sidebar, 30px from the top |
  | Duo open   | None                                     |

## iPhone Duo

- **Consider the Duo in every screen's design, and say where each fixture goes on it.** A fixture is
  UI that stays put on the screen, like the pause button or the currency counts.
- **When the Duo is closed, put the fixtures in its sidebar, below the camera** — an 84px strip down
  the right side. Centre the content in the space beside it, not across the whole screen.
- **On the table with the Duo closed, centre the boxes and the inked button on the full screen width,
  sidebar included** — the only exception to centring content beside the sidebar.
- **When the Duo is open, either way round, lay it out like desktop** — it has no sidebar, so fixtures
  go in the top-right corner and content is centred on the full width.

## Focused states

- **For each moment in a section, show every item that can take focus in its focused state, in at
  least one of that moment's mocks** — controller support is coming.
- **Let any of the moment's mocks carry a focused state** — no single mock has to show them all.

## Building

- **Create a mock's frame in its final spot first, then build inside it in small visible steps.**
- **Read [`dealer-voice`](./dealer-voice.md) before drafting a line for the dealer.**
- **Fill every text layer with a real, plausible string** — who signs off copy is in
  [`CLAUDE.md`](../../CLAUDE.md).
