import type { Chord } from './notation'

const HIGHEST_DEEP_KEY = 47
const OCTAVE = 12
const TOP_KEY = 98

export function deepKeyOf({ keys: [low_key] }: Chord): number {
  return low_key > HIGHEST_DEEP_KEY ? low_key - OCTAVE : low_key
}

export function ladderOf({ keys }: Chord, from: number): number[] {
  const pitches = keys.map((key) => key % OCTAVE)
  const reachable = Array.from({ length: TOP_KEY - from + 1 }, (_, i) => from + i)

  return reachable.filter((key) => pitches.includes(key % OCTAVE))
}
