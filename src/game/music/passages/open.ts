import { readScore } from '../notation'
import type { Passage } from '../passage'
import { climbingNotes } from '../playing/climbing-notes'

const score = `
  Bb2 Bb3 D4 A4
  C3 G3 E4 G4
  A2 C4 E4 G4
  F3 C4 F4 A4
  Bb2 Bb3 D4 F4
  C3 C4 E4 G4
  F3 C4 F4 A4
  F3 A3 C4 G4
  G2 Bb3 D4 F4
  A2 C4 E4 G4
  Bb2 A3 D4 F4
  C3 G3 D4 G4
`

const open: Passage = {
  odds: { table: 2 },
  beat: 0.4,
  swells: [{ chord: 9, chance: 0.5 }],
  way: climbingNotes,
  chords: readScore(score)
}

export default open
