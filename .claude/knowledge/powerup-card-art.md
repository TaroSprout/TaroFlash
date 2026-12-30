---
lastUpdated: 2026-12-30T00:00:00Z
---

# Power-up and moon card art

**Owns how a power-up or moon card's art is designed — its frame, colour, composition, and the Figma
process that produces it.** No `paths:`: designing a card starts in Figma, not in a file, so read it
by name before designing or restyling either. Sections cover power-ups unless they name moons. Where an item's icon and palette are declared:
[`items`](../rules/items.md). Shared principles: [`authoring`](../rules/authoring.md).

⚠️ This is the design target, not what ships: `src/components/items/powerup-card/` still draws the
previous white-bordered division cards, under the previous names, and `src/components/moon-card/` the
previous moons. The exceptions are `src/game/components/minor-arcana-card/`, which draws The Fool, Old
Willow, Lotus, and The Ram in this style, and `src/game/components/moon-card/`, which draws all six
moons.

## The set

| Card        | Item key in `shared/items` | Eye      | Accent                      |
| ----------- | -------------------------- | -------- | --------------------------- |
| The Fool    | `beginnersLuckItem`        | Open     | Confetti around the hat     |
| Old Willow  | `steadyHandItem`           | Open     | Leaves on the wind          |
| Lotus       | `redemptionItem`           | Open     | Ripples under the stem      |
| The Ram     | `longShotItem`             | Open     | Laurel above the horns      |
| The Torch   | `hotHandItem`              | Closed   | Embers thrown off the flame |
| Mountain    | `gritItem`                 | Closed   | Birds beside the peak       |
| The Lantern | `consolationItem`          | Guardian | Smaller lanterns drifting   |
| The Wheel   | `drawAgainItem`            | Cat      | None                        |

- **Name a card after a tarot-like object, being, or force, never after its effect.**
- **Use "The" only for a character, or where the bare word falls flat.**
- **Settle a name with me before it reaches `src/locales/`** — the four open-eye names are approved for
  the app, the other four for mocks only.

## Suits

The suit says what sets the card off. Only the eye shows it, never the colour.

| Eye      | Meaning                     |
| -------- | --------------------------- |
| Open     | Watches for a kind of card  |
| Closed   | Builds over several answers |
| Guardian | Softens a fail              |
| Cat      | Bends the rules             |

- **Give a new card its suit by its effect, never by its art.**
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
  bottom edge**, as the Torch's handle and Old Willow's trunk do.
- **Set that shape's edges beside or between the words**, never through a letter.

## Colour

Each card picks its background to suit its scene, and no two power-ups share one.

| Card        | Background   | Base      | Blob                 |
| ----------- | ------------ | --------- | -------------------- |
| The Torch   | Pine         | `#17443c` | `#205549`            |
| Lotus       | Teal         | `#135e65` | `#1c7177`            |
| The Wheel   | Terracotta   | `#964d26` | `#a5592f`            |
| The Ram     | Brick        | `#8b2e29` | `#9b3c35`            |
| The Fool    | Rose         | `#a8495f` | `#b05169`            |
| The Lantern | Night blue   | `#24456c` | `#295378`, `#306084` |
| Old Willow  | Plum         | `#683d63` | `#784c72`            |
| Mountain    | Morning blue | `#3d6f91` | `#457597`            |

| Shared set | Colours                                    |
| ---------- | ------------------------------------------ |
| Light      | `#fff4e2`, `#f1dcbc`                       |
| Gold       | `#fbc56f`, `#edae4b`                       |
| Accents    | `#d9798a`, `#eca0a8`, `#9cc77f`, `#5fb0a5` |
| Darks      | `#6b2a4c`, `#6e3d22`, `#17283f`, `#2e1a14` |

- **Judge a background against the whole deck zoomed out**: no colour family leads, and at most one
  background is plum and one is green.
- **Keep backgrounds rich but never loud** — greying them all turned the deck to wine and olives, and
  full saturation drowned the art.
- **Keep the background's hue out of the hero, darks included**, so the art never sinks in.
- **Put the strongest colour in the hero, never in the background.**
- **Colour a hero from the shared set first**, adding a tint or shade only to separate neighbouring
  parts.
- **Keep the line, eye, and name in `#fff4e2` on every card, at 4.5:1 or better against the
  background**, darkening the background to get there, never the cream.
- **Keep the same colours in dark mode.**

## Card types

- **Give each card type its own background and frame**, so a new type never needs a spare hue.
- **Keep the near-black indigo sky and the gold ring for moons only.**

## Composition

- **Build each card around one bold hero that fills the frame.**
- **Put two soft, lopsided blobs behind the hero: one low and one floating.**
- **Keep blobs as pure backdrop, behind the frame line and all art** — a blob never hides part of the
  hero or acts as its ground.
- **Make each blob a small step lighter than its base, in the same hue** — a contrasting band reads as
  ground.
- **Compose the blobs differently on every card.**
- **Run a trunk, a handle, or a mountain off the card's bottom edge**, never cut off by a blob.
- **Give each card at most one accent, and one that belongs to its hero**, in short tapered strokes
  or small shapes.
- **Build the hero's curves from a few long circle arcs that join smoothly** — chains of short arcs turn
  lumpy.
- **Give a hero life through contrast in the size, width, and direction of its parts**, never through
  wavy edges.
- **Give each nested layer its own gesture**, never a scaled copy of the shape around it — the Torch's
  core stands nearly upright while its outer flame blows.
- **Spread loose accent pieces around the hero with uneven gaps**, never clumped in one spot.
- **Vary loose pieces in size without shrinking them with distance.** The Lantern's five small lanterns
  are the one exception: they shrink and dim as they drift away.
- **Simplify a busy hero to fewer, bolder shapes in fewer shades** — Old Willow works with 18 drapes in
  two greens, not 39 in three.
- **Line up the parts of an object on one axis**, even when the object is tilted.
- **Place a light source where it could really burn** — the Lantern's flame stands on a burner inside the
  opening, and its tip glows through the paper.
- **Draw the Lantern as a sky lantern rising untethered** — ribbed paper lanterns read as beehives, and
  small ones on strings as Christmas ornaments.

## Never

- **No cream panel or white card behind the art.**
- **No gradients, shadows, outlines, texture, or foil** — foil is a gameplay mod in the Session
  Game epic, not a power-up marker.
- **Cast a card's shadow outside its art, never in it**: hard-edged, 4px left and 4px down, black at 25%.
- **No ornament on the frame** — stars, dots, double lines, and corner motifs were all rejected.
- **No plate or pill behind the name.**
- **No pips or charge counts in the art** — a count chip sits on top, outside this design.

## Moons

Moons are their own, rarer set: they keep the power-ups' size and flat shapes, and swap the suit, the
scooped cream frame, and the blobs for a night sky, a gold ring of phases, and clouds.

| Card        | Moon                                                                 |
| ----------- | -------------------------------------------------------------------- |
| New Moon    | Dark disc, a cream `#fff4e2` sliver on its upper-left edge           |
| Crescent    | Lit on the right, its inner edge a true circle, with long points     |
| Full Moon   | Fully lit                                                            |
| Waning Moon | Lit on the left, its shadow line a half ellipse from pole to pole    |
| Eclipse     | `#0f0b22` disc inside a lit ring with uneven flames curling off it   |
| Blue Moon   | Full disc in `#6f7cc4`, the same periwinkle as its phase on any card |

- **Make the moon the first thing the eye lands on, the ring second, and the clouds third.**
- **Tell moons apart by the moon and its lit phase, never by the clouds.**
- **Stack every card in one order**: sky, dots and stars, moon, corner and back clouds, ring and
  phases, front bank, name.
- **Draw every moon 178px across, centred at (140, 148), lit in `#fbc56f`.** Eclipse's disc is 151px, to
  leave room for its flames.
- **Paint a moon's dark side `#26234f`**, so the lit part leads.
- **Ring every part-lit moon and New Moon with one unbroken 1.8px `#8b7cd0` line, the lit shape wholly
  inside it** — a line that tapers or breaks at the lit tips spoils the circle.
- **Set the name in `#ddd0f5`, 10px higher than a power-up's, with no line beside it.**
- **Never give a moon a face, craters, hills, or an eye.**

### Moon sky

- **Keep the sky one flat `#17122e`** — a glow behind the moon and rays fanning out from it were both
  rejected.
- **Put 4 or 5 soft `#f4effc` four-pointed stars in open sky**, in clearly different sizes.
- **Scatter about 12 cyan `#5cc3d6` and 14 indigo `#383070` dots, 2 to 3px, evenly over the sky.**
- **Keep stars and dots on the sky only**, clear of the moon, the ring, and the clouds.
- **Keep cyan the only sparkle colour** — drifting rainbow colours and coloured cloud outlines were
  rejected.

### Moon ring

- **Draw one full circle on every card, in gold `#e9ad50` at 3.1px**: radius 113.5, centred on the moon,
  its bottom hidden by the front bank.
- **Set the six phases on the ring at -105°, -63°, -21°, 21°, 63°, and 105° from the top, the same on
  every card**, so they space evenly around the part that shows.
- **Break the ring 5.5px short of each phase.**
- **Draw the card's own phase lit and larger, 28px against 18px, and match it to the big moon's look.**
- **Let Eclipse's flames reach past the ring**, with softly rounded tips that never touch a phase. No
  other moon crosses it.

### Moon clouds

| Bank  | Fill      | Outline   | Specks    |
| ----- | --------- | --------- | --------- |
| Front | `#3d2f6b` | `#5a4a90` | `#4c3d7e` |
| Back  | `#2a2150` | `#43367a` | `#362c62` |

- **Grow clouds in from the card's edges as solid banks**: a heavy one along the bottom, smaller ones
  in the top corners.
- **Build every puff from one perfect circle, the small ones included** — the outline exposes any arc
  that isn't true.
- **Keep a bottom bank to 6 or 7 puffs of clearly different sizes**, mostly large, never a row of equal
  humps or tiny bumps.
- **Outline clouds at 1.6px in a tone close to their fill** — pale outlines compete with the moon.
- **Scatter about 25 short specks over a card's clouds**, 5 to 7px long and 2.8px thick with round ends,
  in the tone above — waves and any stronger pattern bury the cloud lines.
- **Keep the darker bank behind the lighter one everywhere** — sky, back, and front read as three steps of one purple.
- **Keep blue out of the clouds**, so Blue Moon and its phase are the only large blue in the set.
- **Keep back clouds behind the ring and clear of the moon, with sky showing between** — a cloud over the
  moon but under the ring looks looped through the ring.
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

- File `tWBcRFMLCNaxmAN1gudaQl`, page `Game – Shared` (`4963:8706`); older studies sit in section `4963:10450`
  ("Card Study").
- `Minor Arcana` (`5267:8240`) — the current power-ups, moons, and colour swatches.
- `Eye suit marks` (`5044:8258`) and `Shared frame` (`5044:8278`) — the suit eyes, and the shared line on
  a blank card, both loose on the page.
- `PU card / division study` (`4506:5362`) — the previous style's divisions.
