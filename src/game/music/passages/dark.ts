import { readScore } from '../notation'
import type { Passage } from '../passage'
import { returningNotes } from '../playing/returning-notes'

const score = `
  D3 A3 D4 F4
  D3 A3 D4 A4
  Eb3 Bb3 D4 G4
  Eb3 Bb3 D4 F4
  D3 A3 D4 F4
  D3 Bb3 D4 F4
  G2 Bb3 D4 G4
  G2 Bb3 D4 F4
  E3 Bb3 D4 G4
  E3 Bb3 D4 E4
  A2 A3 C#4 G4
  A2 A3 C#4 E4
`

const dark: Passage = {
  odds: { table: 1 },
  beat: 0.54,
  swells: [
    { chord: 3, chance: 1 },
    { chord: 7, chance: 1 },
    { chord: 11, chance: 1 }
  ],
  way: returningNotes,
  chords: readScore(score)
}

export default dark
