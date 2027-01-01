import type { Random } from '@/utils/shuffle'
import type { Chord } from './notation'
import type { PianoNote } from './note'
import type { MusicScene } from './scenes'

export type ChordTurn = {
  chord: Chord
  index: number
  beat: number
  has_tune: boolean
  random: Random
}

export type Passage = {
  odds: Readonly<Record<MusicScene, number>>
  beat: number
  swells: readonly { chord: number; chance: number }[]
  play: (turn: ChordTurn) => PianoNote[]
  chords: readonly Chord[]
}

const files = import.meta.glob<Passage>('./passages/*.ts', { eager: true, import: 'default' })

export const PASSAGES: readonly Passage[] = Object.values(files)
