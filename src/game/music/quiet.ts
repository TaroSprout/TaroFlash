import type { Random } from '@/utils/shuffle'
import { between, pickByOdds, type Range } from './chance'
import { keyOf } from './notation'
import type { Note, PianoNote, PianoTone, Step } from './note'

const RING = 1

const LAST_CHORD = ['D2', 'D3', 'A3', 'E4'].map(keyOf)
const LAST_TOUCH = { low: 0.6, upper: 0.34, spread: 0.05, pan: -0.15 }
const LAST_SWELL = { lasts: 6.5, loudness: 0.6 }
const STARTS_AFTER = 4

const STRAYS = ['D3', 'A3', 'D4', 'E4', 'F4', 'A4', 'D5'].map(keyOf)
const FIRST_STRAY = { least: 8, most: 14 }
const STRAY_EVERY = { least: 8, most: 16 }
const SECOND = { chance: 0.5, after: { least: 0.9, most: 1.8 }, least_apart: 3 }
const LOUDNESS = { first: { least: 0.3, most: 0.42 }, second: { least: 0.22, most: 0.32 } }
const PAN = { least: -0.25, most: 0.25 }
const SILENT_END = 5

export const QUIET_TONES: PianoTone[] = [...LAST_CHORD, ...STRAYS].map((key) => ({
  key,
  ring: RING
}))

export function* playQuiet(length: Range, random: Random): Generator<Step> {
  let left = STARTS_AFTER + between(length, random)
  let lasts = between(FIRST_STRAY, random)
  let notes = lastChord()

  while (left - lasts > SILENT_END + SECOND.after.most) {
    yield { notes, lasts }
    left -= lasts
    notes = strayNotes(random)
    lasts = between(STRAY_EVERY, random)
  }

  yield { notes, lasts: left }
}

function lastChord(): Note[] {
  const piano = LAST_CHORD.map((key, i): Note => {
    const loudness = i === 0 ? LAST_TOUCH.low : LAST_TOUCH.upper
    const { spread, pan } = LAST_TOUCH

    return { instrument: 'piano', layer: 'piano', key, ring: RING, at: i * spread, loudness, pan }
  })

  return [
    ...piano,
    { instrument: 'low-strings', layer: 'strings', key: LAST_CHORD[0], at: 0, ...LAST_SWELL }
  ]
}

function strayNotes(random: Random): Note[] {
  const first = strayNote(STRAYS, LOUDNESS.first, random)

  if (random() >= SECOND.chance) return [first]

  const apart = STRAYS.filter((key) => Math.abs(key - first.key) >= SECOND.least_apart)
  const second = strayNote(apart, LOUDNESS.second, random)

  return [first, { ...second, at: between(SECOND.after, random) }]
}

function strayNote(keys: readonly number[], loudness: Range, random: Random): PianoNote {
  return {
    instrument: 'piano',
    layer: 'piano',
    key: pickByOdds(keys, () => 1, random),
    ring: RING,
    at: 0,
    loudness: between(loudness, random),
    pan: between(PAN, random)
  }
}
