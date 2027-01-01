import type { Random } from '@/utils/shuffle'
import { pickByOdds } from '../chance'
import { ladderOf } from '../chord-keys'
import { keyOf, type Chord } from '../notation'
import type { PianoNote, PianoTone } from '../note'
import type { ChordTurn, WayOfPlaying } from '../passage'
import { isPhraseEnd, PHRASE } from './phrase'
import { strike } from './strike'

const PAIR = [
  { climbs: 3, already_climbed: 0 },
  { climbs: 2, already_climbed: 3 }
]
const BEATS_APART = 2
const STARTS = ['C4', 'D4', 'E4', 'F4'].map(keyOf)
const LADDER_FROM = keyOf('C4')
const LEAP = { chance: 0.3, keys: 4 }

const CLIMB = {
  layer: 'piano',
  ring: 2.2,
  latest: 0.035,
  touch: { least: 0.9, most: 1.1 }
} as const
const SWELLING = { from: 0.42, per_note: 0.06 }
const PAN = { left: -0.45, key: 60, keys_across: 32 }
const LOW = { layer: 'piano', ring: 1.5, beat: 0, delay: 0.02, loudness: 0.2, pan: -0.3 } as const
const ANSWER = { layer: 'tune', ring: CLIMB.ring, beat: 4, loudness: 0.34, pan: 0.35 } as const
const HIGHEST_ANSWER = keyOf('A6')
const OCTAVE = 12

export const climbingNotes: WayOfPlaying = { tones: tonesOf, begin }

function begin() {
  let last_key = 0

  return (turn: ChordTurn): PianoNote[] => {
    const { chord, index, random } = turn
    const { climbs, already_climbed } = PAIR[index % PAIR.length]
    const ladder = ladderOf(chord, LADDER_FROM)

    if (already_climbed === 0) last_key = pickByOdds(STARTS, () => 1, random) - 1

    const climb = Array.from({ length: climbs }, (_, i) => {
      last_key = stepUp(ladder, last_key, random)
      const loudness = SWELLING.from + SWELLING.per_note * (already_climbed + i)
      const pan = panOf(last_key)

      return strike({ ...CLIMB, key: last_key, beat: i * BEATS_APART, loudness, pan }, turn)
    })

    return [...climb, ...lowNote(turn), ...answerTo(last_key, turn)]
  }
}

function stepUp(ladder: readonly number[], from: number, random: Random): number {
  const next = ladder.find((key) => key > from + (random() < LEAP.chance ? LEAP.keys : 0))

  return next ?? ladder[ladder.length - 1]
}

function panOf(key: number): number {
  return PAN.left + (key - PAN.key) / PAN.keys_across
}

function lowNote(turn: ChordTurn): PianoNote[] {
  if (!hasLowNote(turn.index)) return []

  const tone = lowToneOf(turn.chord)

  return [strike({ ...LOW, ...tone }, turn)]
}

function hasLowNote(index: number): boolean {
  return index % PHRASE === 0
}

function lowToneOf({ keys: [, key] }: Chord): PianoTone {
  return { key, ring: LOW.ring }
}

function answerTo(last_key: number, turn: ChordTurn): PianoNote[] {
  if (!turn.has_tune || !isPhraseEnd(turn.index)) return []

  const higher_key = last_key + OCTAVE
  const key = higher_key > HIGHEST_ANSWER ? last_key : higher_key

  return [strike({ ...ANSWER, key }, turn)]
}

function tonesOf(chords: readonly Chord[]): PianoTone[] {
  const climbed = chords.flatMap((chord) => ladderOf(chord, LADDER_FROM))
  const climb_tones = climbed.map((key) => ({ key, ring: CLIMB.ring }))
  const low_tones = chords.filter((_, index) => hasLowNote(index)).map(lowToneOf)

  return [...climb_tones, ...low_tones]
}
