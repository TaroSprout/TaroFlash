import type { Random } from '@/utils/shuffle'
import type { Mood } from './moods'
import type { Chord } from './notation'
import type { PianoNote, PianoTone } from './note'

export type ChordTurn = {
  chord: Chord
  index: number
  beat: number
  has_tune: boolean
  random: Random
}

export type PlayChord = (turn: ChordTurn) => PianoNote[]

export type WayOfPlaying = {
  tones: (chords: readonly Chord[]) => PianoTone[]
  begin: () => PlayChord
}

export type Passage = {
  odds: Readonly<Record<Mood, number>>
  beat: number
  swells: readonly { chord: number; chance: number }[]
  way: WayOfPlaying
  chords: readonly Chord[]
}

const files = import.meta.glob<Passage>('./passages/*.ts', { eager: true, import: 'default' })

export const PASSAGES: readonly Passage[] = Object.values(files)
