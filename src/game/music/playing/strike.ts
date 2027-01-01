import { between, type Range } from '../chance'
import type { PianoNote } from '../note'
import type { ChordTurn } from '../passage'

const STEADY = { least: 1, most: 1 }

export type Struck = Omit<PianoNote, 'instrument' | 'at'> & {
  beat: number
  delay?: number
  latest?: number
  touch?: Range
}

export function strike(struck: Struck, turn: ChordTurn): PianoNote {
  const { beat, delay = 0, latest = 0, touch = STEADY, loudness, ...note } = struck

  return {
    ...note,
    instrument: 'piano',
    at: beat * turn.beat + delay + turn.random() * latest,
    loudness: loudness * between(touch, turn.random)
  }
}
