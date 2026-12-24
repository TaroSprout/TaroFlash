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

Moons are their own set: they keep the power-ups' size, name style, cream line, and flat shapes, and
swap the eye, the scooped frame, and the blobs for an arch, a phase row, and clouds.

| Card        | Moon                                                                 |
| ----------- | -------------------------------------------------------------------- |
| New Moon    | Dark disc, a cream `#fff4e2` sliver on its upper-left edge           |
| Crescent    | Lit on the right, its inner edge a true circle, with long points     |
| Full Moon   | Fully lit                                                            |
| Waning Moon | Lit on the left, its shadow line a half ellipse from pole to pole    |
| Eclipse     | `#1b1539` disc inside a lit ring with uneven flames curling off it   |
| Blue Moon   | Full disc in `#6f7cc4`, the same periwinkle as its phase on any card |

- **Make the moon the first thing the eye lands on, the frame second, and the clouds third.**
- **Tell moons apart by the moon and its lit phase, never by the clouds.**
- **Draw every moon 178px across, centred at (140, 148), lit in `#fbc56f`.**
- **Paint a moon's dark side `#2b2a62`.**
- **Ring every part-lit moon and New Moon with one unbroken 1.8px `#7d6fc0` line, the lit shape wholly
  inside it** — a line that tapers or breaks at the lit tips spoils the circle.
- **Keep the sky one flat `#2f2757`, inside the arch and out** — an arch fill boxes the moon in, and a
  glow behind the moon was rejected.
- **Put two `#bfa3e6` stars in open sky**, clear of clouds, phases, and arch.
- **Never give a moon a face, craters, hills, or an eye.**

### Moon frame

- **Draw one arch on every card, in the power-ups' `#fff4e2` at 3.1px**: a true half circle of radius
  113.5 centred on the moon, on vertical sides, ending in two lower scoops and 6.5px stubs beside the
  name.
- **Set the six phases on the arch line itself, evenly spaced, and break the line 5.5px short of
  each** — phases inside the arch crowd the moon and leave the top of the card empty.
- **Keep a clear stretch of line between every two phases**, so the arch still reads as one line.
- **Draw the card's own phase lit and larger, 28px against 18px, and match it to the big moon's look.**
- **Let Eclipse's flames cross in front of the arch and past it**, with softly rounded tips that never
  touch a phase. No other moon crosses it.

### Moon clouds

| Bank  | Fill      | Outline   |
| ----- | --------- | --------- |
| Front | `#6b4fa3` | `#8d74c2` |
| Back  | `#4b3a82` | `#6552a0` |

- **Grow clouds in from the card's edges as solid banks**: a heavy one along the bottom, smaller ones
  in the top corners.
- **Build every puff from one perfect circle, the small ones included** — the outline exposes any arc
  that isn't true.
- **Keep a bottom bank to 6 or 7 puffs of clearly different sizes**, mostly large, never a row of equal
  humps or tiny bumps.
- **Outline clouds at 1.6px in a tone close to their fill** — pale outlines compete with the moon.
- **Fill clouds flat, with no pattern** — waves bury the cloud lines.
- **Keep the darker bank behind the lighter one everywhere** — sky, back, and front read as three steps of one purple.
- **Keep blue out of the clouds**, so Blue Moon and its phase are the only blue in the set.
- **Tuck a back cloud behind the middle of a front puff at a clear angle**, never at the notch between two
  puffs or along a matching arc, where the outlines merge.
- **Let back clouds show off to the sides along the bottom**, never centred under the moon.
- **Keep the bottom bank low enough that nearly the whole moon shows**, and the lit part clear enough
  that its phase never misreads.
- **Keep the area around the name plain.**
- **Arrange the clouds differently on every card**, never as a mirrored copy.

### Cloud lines

A cloud line carries a puff's outline on past the notch and into the cloud, so the cloud looks like it
overlaps itself.

- **Continue the puff's own circle in one stroke, in the outline's colour and width**, with a round
  end inside the cloud.
- **Draw 2 or 3 lines in a bottom bank, on its bigger puffs, with a plain puff between any two** —
  lines on both sides of a small puff look cartoonish.
- **Give a corner cloud one line at most, and none where the card's edge would cut it off.**
- **Branch at most one line per card into another puff**: a second perfect circle tucked behind the
  first, met at the line's end or anywhere along its arch.
- **Vary where the branch meets and which way it curves**, and leave some cards without one.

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
- `Moons / full set v3, no pattern` (`5133:8254`) — the current six moons.
- `PU card / division study` (`4506:5362`) — the previous style's divisions.
