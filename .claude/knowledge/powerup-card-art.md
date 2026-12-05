---
lastUpdated: 2026-12-05T00:00:00Z
---

# Power-up card art

**Owns how a power-up card's art is designed — its frame, inks, composition, and the Figma process
that produces it.** No `paths:`: designing a card starts in Figma, not in a file, so read it by name
before designing or restyling a power-up. Where an item's icon and palette are declared:
[`items`](../rules/items.md). Shared principles: [`authoring`](../rules/authoring.md).

## Frame

- **Every power-up is a playing card: a white border around one full-bleed art panel, at the app's
  card aspect (`--aspect-card`, 7:8).**
- **Take the outer radius and border width from the card face in `src/components/card/index.vue`** —
  `--face-radius` is `clamp(14px, 22cqi, 70px)`; the border is 16px, or 6px at 72px wide and under.
- **Give the panel the outer radius minus the border, so the white frame is one even width.**
- **Design at these two Figma target sizes:**

  | Size         | Card       | Border | Panel      | Outer / panel radius |
  | ------------ | ---------- | ------ | ---------- | -------------------- |
  | Shop detail  | 280 × 320  | 16     | 248 × 288  | 61.6 / 45.6          |
  | Loadout tile | 64 × 73.14 | 6      | 52 × 61.14 | 14.08 / 8.08         |

## Inks

- **Paint a card in exactly four inks: its palette's base, its palette's deep, white, and the shared
  yellow `#fbc56f`** — the yellow carries the one gradient below.
- **Use the base and deep inks selected below from `src/styles/main.css`:**

  | Palette | Base            | Deep            |
  | ------- | --------------- | --------------- |
  | blue    | `#11b7d4` (500) | `#0a7588` (650) |
  | purple  | `#ad89d8` (500) | `#675694` (700) |
  | pink    | `#f388a5` (500) | `#d4577a` (700) |
  | green   | `#89b197` (500) | `#467d60` (800) |
  | teal    | `#14a690` (500) | `#0b7566` (700) |

- **Use yellow once per card, on one shape** — a disc, a sun, one chevron — never spread across the
  field.
- **Fill that yellow shape with a top-to-bottom linear gradient**: `#fbc56f` mixed 45% toward white
  at the top, 35% toward `#f39a3c` at the bottom. Every other shape stays flat.
- **Ink the icon white on base or deep, and deep on yellow or a white badge.**

## Composition

- **Divide the panel with one large, intentional shape system from the catalogue below** — the
  division carries the card's identity, not the frame or the icon.
- **Pick the division that echoes what the power-up does.**
- **Size and place the icon on purpose against the division** — centred on a disc or badge, or set in
  the open field opposite a cropped shape, never floating loose over a split.
- **Never let one band cut the panel in half with the icon parked above it** — the field reads as
  two cards.
- **Keep shapes flat and simple: no outlines, no texture, no hand-drawn detail.**

## Never

- **No shadows.**
- **No pips or charge counts in the art** — a count chip sits on top, outside this design.
- **No radial gradients, and no gradient on anything but the yellow accent** — a panel-wide sheen,
  shade, diagonal light, or per-shape tonal gradient was studied and rejected.
- **No patterned border around a plain centre** — that is the paperclip reward card's layout.
- **No foil finish** — foil is a gameplay mod in the Session Game epic, not a power-up marker.
- **No sunburst rays and no multiply-blended overlaps** — both rejected as too loud for the loadout.

## Division catalogue

Every division built and judged so far, with the power-up it carries today. Sunburst and Overlap
were studied and rejected (see Never).

| Division                  | Shape                                                                             | Carries                       |
| ------------------------- | --------------------------------------------------------------------------------- | ----------------------------- |
| Horizon                   | Deep ground under a base sky, yellow sun half-sunk on the line                    | Fail rescue — a new dawn      |
| Vertical mirror           | Base and deep halves, icon twice, the second turned 180°                          | Reshuffle — the flip          |
| Concentric rings          | Alternating base/deep rings, yellow centre disc                                   | Long-held — tree rings, age   |
| Cropped disc              | Deep-ringed yellow disc entering from the top-right corner, icon bottom-left      | New card — something arriving |
| Chevron field             | Upward base/deep chevrons over the whole panel, one yellow, icon on a white badge | Streak — momentum, rank-up    |
| Harlequin                 | 3 × 4 deep diamonds on base                                                       | —                             |
| Quadrants                 | Base/deep checker of four                                                         | —                             |
| Rainbow arches            | Base/deep arches from the bottom edge                                             | —                             |
| Stripes                   | Vertical base/deep stripes, icon on a white badge                                 | —                             |
| Zigzag                    | Deep zigzag ground                                                                | —                             |
| Wave                      | Deep wave ground                                                                  | —                             |
| Card stack / one new cell | Fanned card shapes, or a grid of card cells with one yellow                       | —                             |

- **Never give two cards in one loadout the same division.**

## Process

- **Build every card in Figma as one component set on the shared grid, never as separately drawn
  frames.**
- **Explore with the placeholder icon (`PU icon / placeholder`), then swap in the app's icon from
  `src/assets/icons/`** once the composition is chosen.
- **Judge every card inside a mixed loadout strip of all five tiles at 64px, never on its own.**
- **Lay a card's art out on the panel coordinates, scaling to the small size with a floor on every
  shape and icon** so the tile still reads.

## Figma

- File `tWBcRFMLCNaxmAN1gudaQl`, page "App", section `2741:905` ("study-session").
- `PU card / deck v1` (`4507:5914`) — the chosen five, `Power-up` × `Size`; review frame
  `4507:5915`.
- `PU icon / *` (`4507:5794`–`4507:5806`) — the five app icons as recolourable components.
- `PU card / division study` (`4506:5362`) — the twelve divisions in pink.
- `PU card spec` — the visual spec of this doc, beside the deck.
