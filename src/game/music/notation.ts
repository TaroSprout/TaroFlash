export type Chord = {
  keys: readonly number[]
  late_keys: readonly number[]
  tune: readonly { key: number; beat: number }[]
}

const SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
  '#': 1,
  b: -1
}
const OCTAVE = 12

export function keyOf(name: string): number {
  const pitch = name.split('')
  const octave = pitch.pop()
  const octave_key = (Number(octave) + 1) * OCTAVE

  return pitch.reduce((key, part) => key + SEMITONES[part], octave_key)
}

export function readScore(score: string): Chord[] {
  return score.trim().split('\n').map(readChord)
}

function readChord(line: string): Chord {
  const [chord, tune = []] = line.split('|').map((half) => half.trim().split(/\s+/))
  const held = chord.map((name) => name.split('>').map(keyOf))

  return {
    keys: held.map(([key]) => key),
    late_keys: held.map(([key, late_key = key]) => late_key),
    tune: tune.filter((note) => note !== '-').map(readTuneNote)
  }
}

function readTuneNote(note: string) {
  const [name, timing] = note.split('@')

  return { key: keyOf(name), beat: parseInt(timing) - 1 }
}
