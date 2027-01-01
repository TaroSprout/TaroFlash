---
lastUpdated: 2027-01-01T00:00:00Z
paths:
  - 'src/game/**/*'
  - 'src/sfx/**/*'
  - 'src/assets/audio/**/*'
---

# Game sound

**Owns how the rebuilt game's sound effects sound and how they are chosen.** Reaches you touching
`src/game/`, `src/sfx/`, or an audio file. Wiring a sound into code belongs to [`sfx`](./sfx.md);
music is out of scope.

## Character

- **Short and dry.** A game sound has almost no bass and no clear pitch.
  - Bad: a long or thumpy recording; a melodic or cute interface tone.
  - Good: a recording of a real object, cut very short.
- **One set of materials.** Sounds that play near each other come from card, wood, and game pieces.

## Length

- **Never longer than the movement.** A sound ends by the time the movement it belongs to ends.
  - Shipped examples, not limits: `box.pass` 0.06s, `box.close` 0.1s, `box.open` 0.3s.

## One sound per move

- **Cover every part of the move with one sound.** The parts that follow or lead into it stay silent.
  - Bad: one sound for the box travelling, another for its lid, another as it settles.
  - Good: one sound covers the travel and the lid; settling and hovering the lid are silent.
- **Going back is softer.** A close or return sounds quieter and plainer than the opening it undoes.
- **Vary a repeating sound.** A sound that plays in a run picks at random from a small set of similar
  ones, as `box.pass` does from five.

## Layers

- **Layer a different kind of sound.** A second sound under the main one is short, differs in kind,
  and meshes with the movement.
  - Good: a card-box rattle under a swipe.
- **Bake the mix into one file.** A layered sound ships as a single audio file, never as two sounds
  fired together.

## Choosing a sound

- **Don't borrow from the old app.** A new game moment gets a sound chosen for the game, not one the
  old app already plays.
  - Bad: the old app's typing ticks on the table.
- **Leave existing roles alone.** A game role in `src/sfx/roles.ts` that already reuses an old-app
  sound is not a violation to fix.
- **Shortlist by measurement.** Pick candidates by measured length, bass, and pitch, never by
  filename.
- **Match loudness first.** Level every candidate to the same loudness before the user compares them.
- **The user picks, by ear, in the running app.** Give them a dev panel to switch between
  candidates, and never pick for them.
- **Play a repeating sound as a run.** The panel plays it several times in a row, not as one hit.
- **Never commit the panel.** Once the user picks, delete it and every unpicked audio file.
