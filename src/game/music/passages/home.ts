import { readScore } from '../notation'
import type { Passage } from '../passage'
import { quietChords } from '../playing/quiet-chords'

const score = `
  D3 A3 E4 F4      | A4@1x3 E5@4x3
  D3 A3 D4 F4      | F5@1x3 D5@4x3
  D3 Bb3 D4 G4     | Bb4@1x3 D5@4x3
  D3 A3 D4 F4      | D5@1x6
  F3 C4 E4 A4      | C5@1x3 A5@4x3
  E3 C4 E4 G4      | G5@1x3 C5@4x3
  Bb2 Bb3 D4 A4    | D5@1x3 F5@4x3
  A2 A3 D4>C#4 E4  | E5@1x3 C#5@4x3
  D3 A3 D4 F4      | D5@1x3 F5@4x3
  C3 A3 C4 E4      | G5@1x3 E5@4x3
  Bb2 Bb3 D4 F4    | D5@1x3 Bb4@4x3
  A2 A3 C4 F4      | C5@1x3 A4@4x3
  G2 Bb3 D4 A4     | Bb4@1x3 G5@4x3
  F3 A3 D4 F4      | F5@1x3 E5@4x3
  E3 Bb3 D4 G4     | E5@1x3 Bb4@4x3
  A2 A3 C#4 G4     | A4@1x3 C#5@4x3
`

const home: Passage = {
  odds: { table: 3 },
  beat: 0.4,
  swells: [
    { chord: 8, chance: 0.5 },
    { chord: 15, chance: 1 }
  ],
  play: quietChords({ is_sparse: false }),
  chords: readScore(score)
}

export default home
