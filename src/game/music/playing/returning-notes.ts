import { deepKeyOf } from '../chord-keys'
import { keyOf, type Chord } from '../notation'
import type { PianoNote, PianoTone } from '../note'
import type { ChordTurn, WayOfPlaying } from '../passage'
import { isPhraseEnd } from './phrase'
import { strike } from './strike'

const OCTAVE = 12
const RING = 1.6
const DEEP = { layer: 'piano', ring: RING, beat: 0, loudness: 0.95, pan: -0.1 } as const
const FAINT = {
  layer: 'piano',
  ring: 1.4,
  beat: 0,
  delay: 0.03,
  loudness: 0.22,
  pan: -0.1
} as const

const PAIR_KEYS = ['A3', 'Bb3'].map(keyOf)
const TURNED_KEYS = [...PAIR_KEYS].reverse()
const TURNS_ON = keyOf('C#4')
const PAIR_HAND = { layer: 'piano', ring: RING, pan: 0.12 } as const
const FIRST = { ...PAIR_HAND, beat: 0, loudness: 0.5, latest: 0.03 }
const SECOND = { ...PAIR_HAND, beat: 2, loudness: 0.4, latest: 0.05 }
const ANSWER = { layer: 'tune', ring: RING, beat: 4, loudness: 0.3, pan: 0.35 } as const

export const returningNotes: WayOfPlaying = { tones: tonesOf, begin: () => play }

function play(turn: ChordTurn): PianoNote[] {
  return isDeep(turn.index) ? deepNotes(turn) : returningPair(turn)
}

function isDeep(index: number): boolean {
  return index % 2 === 0
}

function deepNotes(turn: ChordTurn): PianoNote[] {
  const key = deepKeyOf(turn.chord)

  return [strike({ ...DEEP, key }, turn), strike({ ...FAINT, key: key + OCTAVE }, turn)]
}

function returningPair(turn: ChordTurn): PianoNote[] {
  const [first_key, second_key] = turn.chord.keys.includes(TURNS_ON) ? TURNED_KEYS : PAIR_KEYS
  const pair = [
    strike({ ...FIRST, key: first_key }, turn),
    strike({ ...SECOND, key: second_key }, turn)
  ]

  if (!turn.has_tune || !isPhraseEnd(turn.index)) return pair

  return [...pair, strike({ ...ANSWER, key: second_key + OCTAVE }, turn)]
}

function tonesOf(chords: readonly Chord[]): PianoTone[] {
  const deep_keys = chords.filter((_, index) => isDeep(index)).map(deepKeyOf)
  const deep_tones = deep_keys.flatMap((key) => [
    { key, ring: DEEP.ring },
    { key: key + OCTAVE, ring: FAINT.ring }
  ])
  const pair_tones = PAIR_KEYS.flatMap((key) => [
    { key, ring: RING },
    { key: key + OCTAVE, ring: RING }
  ])

  return [...deep_tones, ...pair_tones]
}
