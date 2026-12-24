---
lastUpdated: 2026-12-24T00:00:00Z
---

# Power-up and moon card art

**Owns how a power-up or moon card's art is designed — its frame, colour, composition, and the Figma
process that produces it.** No `paths:`: designing a card starts in Figma, not in a file, so read it
by name before designing or restyling either. Sections cover power-ups unless they name moons. Where an item's icon and palette are declared:
[`items`](../rules/items.md). Shared principles: [`authoring`](../rules/authoring.md).

⚠️ This is the design target, not what ships: `src/components/items/powerup-card/` still draws the
previous white-bordered division cards, under the previous names, and `src/components/moon-card/` the
previous moons.

## The set

| Card         | Item key in `shared/items` | Eye     | Field     | Accent                     |
| ------------ | -------------------------- | ------- | --------- | -------------------------- |
| The Fool     | `beginnersLuckItem`        | Open    | Violet    | Confetti around the hat    |
| Old Willow   | `steadyHandItem`           | Open    | Teal      | Leaves on the wind         |
| The Lotus    | `redemptionItem`           | Open    | Blue      | Ripples under the stem     |
| The Ram      | `longShotItem`             | Open    | Teal      | Laurel above the horns     |
| The Torch    | `hotHandItem`              | Closed  | Raspberry | Rays around the flame      |
| The Mountain | `gritItem`                 | Closed  | Blue      | Birds beside the peak      |
| Lantern      | `consolationItem`          | Weeping | Raspberry | Glow marks around the body |
| The Wheel    | `drawAgainItem`            | Cat     | Violet    | None                       |

- **Name a card after a tarot-like object, being, or force, never after its effect.**
- **Use "The" only for a character, or where the bare word falls flat.**
- **Settle a name with me before it reaches `src/locales/`** — the names above are approved for
  mocks only.

## Eyes

The eye is the card's suit: it says what sets the card off.

| Eye     | Meaning                     |
| ------- | --------------------------- |
| Open    | Watches for a kind of card  |
| Closed  | Builds over several answers |
| Weeping | Softens a fail              |
| Cat     | Bends the rules             |

- **Give a new card its eye by its effect, never by its art or colour.**
- **Show the eye once, in the top-left corner, where it takes the place of the frame's scoop.**
- **Keep every eye recognisable by its outline alone at card size**, not by its pupil.

## Frame

- **Draw every card at 280 × 320 (`--aspect-card`, 7:8) with an outer radius of 61.6, the art
  running full bleed.**
- **Use the one shared line component on every card, never a redrawn copy.**
- **Draw the line 3.1px wide, 24px in from the card edge.**
- **Scoop the other three corners identically, at radius 38.**
- **End the line in plain tapers short of the eye**, equally far from it on both sides.
- **Keep the line close to straight, with an even weight and no visible wobble.**
- **Turn each lower scoop into a 14px stub of bottom line** — the line never ends on a scoop.
- **Centre the name between the two stubs**, in Tilt Warp at 18px on every card.
- **Let the art cross in front of the line where it does so clearly, and otherwise keep it well
  inside** — art that runs along the line reads as a mistake.
- **Keep art, accents, and blob edges off the eye, the name, and the scoops.**

## Colour

| Field     | Base      | Blob      |
| --------- | --------- | --------- |
| Raspberry | `#973452` | `#b24c68` |
| Blue      | `#2b5992` | `#4271ab` |
| Teal      | `#036d6d` | `#2c8585` |
| Violet    | `#634591` | `#795caa` |

- **Pick the field for the art and for variety in the set** — colour carries no game meaning.
- **Never use a brown, maroon, orange, or yellow field**: the first two look muddy, the last two
  swallow the light.
- **Put the shared yellow `#fbc56f` on one focal part of the hero or its sun**, and nowhere else.
- **Paint the line, eye, and name in `#fff4e2`.**
- **Keep the same colours in dark mode.**

## Composition

- **Build each card around one bold hero that fills the frame.**
- **Set the hero on two soft, lopsided blobs: one ground and one floating.**
- **Keep each blob about .08 OKLCH lightness above its field**, so it shows at a glance.
- **Compose the blobs differently on every card, above all on cards sharing a field.**
- **Give each card at most one accent, and one that belongs to its hero**, in short tapered strokes
  or small shapes.
- **Draw the hero with organic, slightly uneven curves**, never assembled from circles and pills.
- **Line up the parts of an object on one axis**, even when the object is tilted.

## Never

- **No gradients, shadows, outlines, texture, or foil** — foil is a gameplay mod in the Session
  Game epic, not a power-up marker.
- **No ornament on the frame** — stars, dots, double lines, and corner motifs were all rejected.
- **No plate or pill behind the name.**
- **No pips or charge counts in the art** — a count chip sits on top, outside this design.

## Moons

Moons are their own set: they keep the power-ups' size, name style, and flat hand-drawn shapes, and
swap the eye, the scooped frame, and the blobs for an arch, a phase row, and clouds.

| Card        | Moon                                                                |
| ----------- | ------------------------------------------------------------------- |
| New Moon    | Dark disc, a pale `#e4d6f7` sliver on its upper-left edge           |
| Crescent    | Lit on the right, its inner edge a true circle, with long points    |
| Full Moon   | Fully lit                                                           |
| Waning Moon | Lit on the left, its shadow line a half ellipse from pole to pole   |
| Eclipse     | `#1b1539` disc inside a lit ring with uneven flames curling off it  |
| Blue Moon   | Full disc in `#7d6fc0`, the colour of the other moons' outline ring |

- **Make the moon the first thing the eye lands on, the clouds second, and the arch third.**
- **Tell moons apart by the moon and its lit phase, never by the clouds.**
- **Draw every moon 156px across, centred at (140, 148), lit in `#fbc56f`.**
- **Paint a moon's dark side `#2b2a62`.**
- **Ring every part-lit moon and New Moon with one unbroken 1.8px `#7d6fc0` line, the lit shape wholly
  inside it** — a line that tapers or breaks at the lit tips spoils the circle.
- **Round Eclipse's flame tips slightly and let the upper flames rise between the phases**, never
  touching one.
- **Frame the card with one unbroken arch and two lower scoops, identical on every card**: `#b888ca`,
  3.1px, ending in 6.5px stubs beside the name.
- **Fill the arch to its line with `#3a3169`, over a `#2f2757` sky.**
- **Set all six phases just inside the arch, the card's own lit and larger**: 20px against 12.4px.
- **Match the lit phase to the big moon's look.**
- **Put two `#bfa3e6` stars in open sky**, clear of clouds, phases, and arch.
- **Never give a moon a face, craters, hills, or an eye.**

### Moon clouds

| Bank         | Fill      | Waves     | Edge      |
| ------------ | --------- | --------- | --------- |
| Purple, main | `#6b4fa3` | `#7a5fb1` | `#ab97d8` |
| Blue, behind | `#46708f` | `#557e9c` | `#8fb2ca` |

- **Grow clouds in from the card's edges as solid banks**: a heavy one along the bottom, a smaller one
  in a top corner.
- **Scallop each bank with smooth, true arcs of clearly different sizes**, never thin arms, ribbons, or
  runs of tiny bumps.
- **Keep blue behind purple everywhere** — a background colour in front stops reading as background.
- **Let blue show off to the sides along the bottom**, never centred under the moon.
- **Let blue peek from one spot behind a corner cloud**, never along its whole edge.
- **Keep the bottom bank low enough that nearly the whole moon shows.**
- **Keep the lit part of the moon clear enough that its phase never misreads.**
- **Draw the edge at 1.6px, dimmer than the moon** — near-white lines upstage it.
- **Draw no lines inside a cloud besides the waves.**
- **Fill clouds with the quiet overlapping-arc wave pattern, at an arc radius of about 28.**
- **Arrange the clouds differently on every card**, never as a mirrored copy.

## Process

- **Mock a new card in Figma beside the current set, and judge it among the others, never alone.**
- **Redraw a hero that isn't working from a blank card**, never by patching the old drawing.
- **Draw paths by hand; ask me before spending Figma AI credits.**

## Open

- The 64px loadout tile has no design in this style yet.
- Round cards have not been brought into this style.

## Figma

- File `tWBcRFMLCNaxmAN1gudaQl`, page `4963:8706`, section `4963:10450` ("Card Study").
- `Card universe / study v8` (`5044:8231`) — the current set (`5044:8456`), the shared line
  (`5044:8233`), and the eyes (`5044:8259`).
- `Moons / full set v2` (`5121:8246`) — the current six moons.
- `PU card / division study` (`4506:5362`) — the previous style's divisions.
