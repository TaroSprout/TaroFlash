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

| Card        | Item key in `shared/items` | Eye      | Accent                      |
| ----------- | -------------------------- | -------- | --------------------------- |
| The Fool    | `beginnersLuckItem`        | Open     | Confetti around the hat     |
| Old Willow  | `steadyHandItem`           | Open     | Leaves on the wind          |
| Lotus       | `redemptionItem`           | Open     | Ripples under the stem      |
| The Ram     | `longShotItem`             | Open     | Laurel above the horns      |
| The Torch   | `hotHandItem`              | Closed   | Embers thrown off the flame |
| Mountain    | `gritItem`                 | Closed   | Birds beside the peak       |
| The Lantern | `consolationItem`          | Guardian | Small paper lanterns afloat |
| The Wheel   | `drawAgainItem`            | Cat      | None                        |

- **Name a card after a tarot-like object, being, or force, never after its effect.**
- **Use "The" only for a character, or where the bare word falls flat.**
- **Settle a name with me before it reaches `src/locales/`** — the names above are approved for
  mocks only.

## Suits

The suit says what sets the card off. The eye and the field colour both show it.

| Eye      | Meaning                     | Field  | Base      | Blob      |
| -------- | --------------------------- | ------ | --------- | --------- |
| Open     | Watches for a kind of card  | Teal   | `#036d6d` | `#2c8585` |
| Closed   | Builds over several answers | Red    | `#8f2737` | `#a83647` |
| Guardian | Softens a fail              | Blue   | `#2b5992` | `#4271ab` |
| Cat      | Bends the rules             | Violet | `#634591` | `#795caa` |

- **Give a new card its suit by its effect, never by its art.**
- **Take the field from the suit**, never picked for the art or for variety.
- **Show the eye once, in the top-left corner, where it takes the place of the frame's scoop.**
- **Draw each eye as one connected shape that reads as an eye first** — a loose tear under the eye and
  an eye shaped like a teardrop were both rejected.
- **Keep every eye recognisable by its outline alone at card size**, not by its pupil.
- **Draw Open and Closed as one eye, open and shut**: Open's upper lid and five lashes are Closed's,
  flipped upward.
- **Draw Cat as a tilted almond with a sharp, raised outer corner and one tall slit**, without lashes.
- **Draw Guardian as a simplified Eye of Horus**: an almond with one tapered mark falling from under the
  iris and a tail curling out on the right, without a brow.
- **Keep Guardian's mark and tail well apart**, so they never read as the letter R.
- **Make every eye's body 28.6px wide, its almond or lid centred 46px in from the card's left edge.**
- **Centre each eye's whole shape within about 2px of 46px from the top**, nudged by eye so none seems
  to jump from card to card.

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
- **Make one exception for the name: a single plain dark shape running behind it and off the card's
  bottom edge**, as the Torch's handle does.
- **Set that shape's edges beside or between the words**, never through a letter.

## Colour

- **Draw each hero in three inks: lighter and darker shades of its field, gold, and cream.**
- **Allow one dark accent outside those inks where the drawing needs it** — Old Willow's `#3b2047`
  trunk and the Ram's `#8a5518` horn ridges are the only two.
- **Use `#fbc56f` as the main gold and `#fff4e2` as the main cream**, stepping either darker only to
  separate neighbouring parts.
- **Keep deeper golds bright, never brown** — brown petals turned the Lotus autumnal.
- **Mix the inks differently on cards sharing a field**, so they differ at a glance.
- **Keep the red clear of purple and of salmon.**
- **Paint the line, eye, and name in `#fff4e2`.**
- **Keep the same colours in dark mode.**

## Card types

- **Give each card type its own background and frame**, so a new type never needs a spare hue.
- **Keep the near-black sky and the gold frame for moons only.**

## Composition

- **Build each card around one bold hero that fills the frame.**
- **Put two soft, lopsided blobs behind the hero: one low and one floating.**
- **Keep blobs as pure backdrop, behind the frame line and all art** — a blob never hides part of the
  hero or acts as its ground.
- **Keep each blob about .08 OKLCH lightness above its field**, so it shows at a glance.
- **Compose the blobs differently on every card, above all on cards sharing a field.**
- **Give each card at most one accent, and one that belongs to its hero**, in short tapered strokes
  or small shapes.
- **Build the hero's curves from a few long circle arcs that join smoothly** — chains of short arcs turn
  lumpy.
- **Give a hero life through contrast in the size, width, and direction of its parts**, never through
  wavy edges.
- **Give each nested layer its own gesture**, never a scaled copy of the shape around it — the Torch's
  core stands nearly upright while its outer flame blows.
- **Spread loose accent pieces around the hero with uneven gaps**, never clumped in one spot.
- **Vary loose pieces in size without shrinking them with distance** — a shrinking trail adds depth to a
  flat card.
- **Line up the parts of an object on one axis**, even when the object is tilted.

## Never

- **No gradients, shadows, outlines, texture, or foil** — foil is a gameplay mod in the Session
  Game epic, not a power-up marker.
- **No ornament on the frame** — stars, dots, double lines, and corner motifs were all rejected.
- **No plate or pill behind the name.**
- **No pips or charge counts in the art** — a count chip sits on top, outside this design.

## Moons

Moons are their own, rarer set: they keep the power-ups' size, cream name, and flat shapes, and swap
the suit, the scooped cream frame, and the blobs for a night sky, a gold arch, a phase row, and clouds.

| Card        | Moon                                                                 |
| ----------- | -------------------------------------------------------------------- |
| New Moon    | Dark disc, a cream `#fff4e2` sliver on its upper-left edge           |
| Crescent    | Lit on the right, its inner edge a true circle, with long points     |
| Full Moon   | Fully lit                                                            |
| Waning Moon | Lit on the left, its shadow line a half ellipse from pole to pole    |
| Eclipse     | `#0f0b22` disc inside a lit ring with uneven flames curling off it   |
| Blue Moon   | Full disc in `#6f7cc4`, the same periwinkle as its phase on any card |

- **Make the moon the first thing the eye lands on, the frame second, and the clouds third.**
- **Tell moons apart by the moon and its lit phase, never by the clouds.**
- **Draw every moon 178px across, centred at (140, 148), lit in `#fbc56f`.**
- **Paint a moon's dark side `#26234f`**, so the lit part leads.
- **Ring every part-lit moon and New Moon with one unbroken 1.8px `#8b7cd0` line, the lit shape wholly
  inside it** — a line that tapers or breaks at the lit tips spoils the circle.
- **Keep the sky one flat `#17122e`, inside the arch and out** — an arch fill boxes the moon in, and a
  glow behind the moon was rejected.
- **Fan 40 even 1.4px `#2b2452` rays out from the moon's centre, the same on every card.**
- **Run each ray unbroken from the moon to the card's edge, behind everything else** — rays trimmed
  around the phases read as tick marks.
- **Put two `#bfa3e6` stars in open sky**, clear of clouds, phases, and arch.
- **Never give a moon a face, craters, hills, or an eye.**

### Moon frame

- **Draw one arch on every card, in gold `#e9ad50` at 3.1px**: a true half circle of radius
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
| Front | `#3d2f6b` | `#5a4a90` |
| Back  | `#2a2150` | `#43367a` |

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

- File `tWBcRFMLCNaxmAN1gudaQl`, page `4963:8706`; older studies sit in section `4963:10450`
  ("Card Study").
- `Minor Arcana` (`5149:8246`) — the current power-ups and moons, the suit eyes (`5044:8258`), and the
  shared line on a blank card (`5044:8278`).
- `PU card / division study` (`4506:5362`) — the previous style's divisions.
