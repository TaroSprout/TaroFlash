import { between } from '../chance'
import type { PianoNote } from '../note'
import type { ChordTurn } from '../passage'

type Struck = { key: number; beat: number; loudness: number; delay?: number }

const LATEST = 0.02
const TOUCH = { least: 0.85, most: 1.1 }
const CHORD_HAND = { layer: 'piano', pan: -0.15 } as const
const TUNE_HAND = { layer: 'tune', pan: 0.18 } as const

const LOW = { beat: 0, loudness: 0.7 }
const UPPER = { beat: 3, late_beat: 4, late_chance: 0.3, loudness: 0.34, spread: 0.03 }
const PASSING = { beat: 5, loudness: 0.26 }
const TUNE = { first: 0.6, rest: 0.48 }
const PHRASE = 4

export function quietChords({ is_sparse }: { is_sparse: boolean }) {
  return (turn: ChordTurn): PianoNote[] => {
    const { chord, index, random, has_tune } = turn
    const [low_key, passing_key, ...upper_keys] = chord.late_keys
    const has_low = !is_sparse || index % 2 === 0
    const has_passing = !is_sparse && index % PHRASE === 1
    const beat = random() < UPPER.late_chance ? UPPER.late_beat : UPPER.beat

    const struck: Struck[] = [
      ...(has_low ? [{ key: low_key, ...LOW }] : []),
      ...upper_keys.map((key, i) => ({ ...UPPER, key, beat, delay: i * UPPER.spread })),
      ...(has_passing ? [{ key: passing_key, ...PASSING }] : [])
    ]
    const chord_notes = struck.map((note) => ({ ...strike(note, turn), ...CHORD_HAND }))

    return has_tune ? [...chord_notes, ...tuneNotes(turn)] : chord_notes
  }
}

function tuneNotes(turn: ChordTurn): PianoNote[] {
  const is_phrase_end = turn.index % PHRASE === PHRASE - 1
  const heard = turn.chord.tune.slice(0, is_phrase_end ? 1 : undefined)

  return heard.map((note, i) => {
    const loudness = i === 0 ? TUNE.first : TUNE.rest

    return { ...strike({ ...note, loudness }, turn), ...TUNE_HAND }
  })
}

function strike({ key, beat, loudness, delay = 0 }: Struck, turn: ChordTurn) {
  return {
    instrument: 'piano' as const,
    key,
    at: beat * turn.beat + delay + turn.random() * LATEST,
    loudness: loudness * between(TOUCH, turn.random)
  }
}
