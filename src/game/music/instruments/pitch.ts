const CONCERT_A = { key: 69, hertz: 440 }
const OCTAVE = 12

export function hertzOf(key: number): number {
  return CONCERT_A.hertz * 2 ** ((key - CONCERT_A.key) / OCTAVE)
}
