import type { Chord } from '../notation'
import type { PianoNote, PianoTone } from '../note'
import type { ChordTurn, WayOfPlaying } from '../passage'
import { isPhraseEnd, PHRASE } from './phrase'
import { strike, type Struck } from './strike'

const RING = 1
const HAND = { ring: RING, latest: 0.02, touch: { least: 0.85, most: 1.1 } }
const CHORD_HAND = { ...HAND, layer: 'piano', pan: -0.15 } as const
const TUNE_HAND = { ...HAND, layer: 'tune', pan: 0.18 } as const

const LOW = { beat: 0, loudness: 0.7 }
const UPPER = { loudness: 0.34 }
const UPPER_TIMING = { beat: 3, late_beat: 4, late_chance: 0.3, spread: 0.03 }
const PASSING = { beat: 5, loudness: 0.26 }
const TUNE = { first: 0.6, rest: 0.48 }

export function quietChords({ is_sparse }: { is_sparse: boolean }): WayOfPlaying {
  function play(turn: ChordTurn): PianoNote[] {
    const { chord, index, random, has_tune } = turn
    const [low_key, passing_key, ...upper_keys] = chord.late_keys
    const has_low = !is_sparse || index % 2 === 0
    const has_passing = !is_sparse && index % PHRASE === 1
    const { late_chance, late_beat, spread } = UPPER_TIMING
    const beat = random() < late_chance ? late_beat : UPPER_TIMING.beat

    const struck: Struck[] = [
      ...(has_low ? [{ ...CHORD_HAND, ...LOW, key: low_key }] : []),
      ...upper_keys.map((key, i) => ({ ...CHORD_HAND, ...UPPER, key, beat, delay: i * spread })),
      ...(has_passing ? [{ ...CHORD_HAND, ...PASSING, key: passing_key }] : [])
    ]
    const chord_notes = struck.map((note) => strike(note, turn))

    return has_tune ? [...chord_notes, ...tuneNotes(turn)] : chord_notes
  }

  return { tones: tonesOf, begin: () => play }
}

function tonesOf(chords: readonly Chord[]): PianoTone[] {
  const keys = chords.flatMap(({ late_keys, tune }) => [
    ...late_keys,
    ...tune.map(({ key }) => key)
  ])

  return keys.map((key) => ({ key, ring: RING }))
}

function tuneNotes(turn: ChordTurn): PianoNote[] {
  const heard = turn.chord.tune.slice(0, isPhraseEnd(turn.index) ? 1 : undefined)

  return heard.map((note, i) => {
    const loudness = i === 0 ? TUNE.first : TUNE.rest

    return strike({ ...TUNE_HAND, ...note, loudness }, turn)
  })
}
