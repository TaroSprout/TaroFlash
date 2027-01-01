import { readScore } from '../notation'
import type { Passage } from '../passage'
import { quietChords } from '../playing/quiet-chords'

const score = `
  D3 A3 E4 F4      | A5@1x6
  D3 A3 D4 A4      | -
  Bb2 Bb3 D4 A4    | F5@1x6
  Bb2 A3 D4 F4     | -
  G2 Bb3 D4 A4     | D5@1x6
  G2 Bb3 D4 F4     | -
  A2 A3 D4 E4      | E5@1x6
  D3 A3 D4 E4      | -
`

const nearly_empty: Passage = {
  odds: { table: 2 },
  beat: 0.4,
  swells: [],
  play: quietChords({ is_sparse: true }),
  chords: readScore(score)
}

export default nearly_empty
