import type { Random } from '@/utils/shuffle'
import type { StringSwell, Step } from './note'
import type { Passage } from './passage'

const BEATS_PER_CHORD = 6
const SWELL = { instrument: 'low-strings', layer: 'strings', at: -0.3, loudness: 0.75 } as const
const SWELL_BEATS = 11
const OCTAVE = 12
const HIGHEST_STRING_KEY = 47

export function* playPassage(
  passage: Passage,
  tune_chance: number,
  random: Random
): Generator<Step> {
  const { chords, beat, play } = passage
  const has_tune = random() < tune_chance

  for (const [index, chord] of chords.entries()) {
    const piano = play({ chord, index, beat, has_tune, random })
    const swells = swellsUnder(passage, index, random)

    yield { notes: [...piano, ...swells], lasts: BEATS_PER_CHORD * beat }
  }
}

function swellsUnder({ swells, chords, beat }: Passage, index: number, random: Random) {
  const [low_key] = chords[index].keys
  const key = low_key > HIGHEST_STRING_KEY ? low_key - OCTAVE : low_key
  const rising = swells.filter(({ chord, chance }) => chord === index + 1 && random() < chance)

  return rising.map((): StringSwell => ({ ...SWELL, key, lasts: SWELL_BEATS * beat }))
}
