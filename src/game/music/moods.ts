import type { Range } from './chance'
import type { Layer } from './note'

export type Mood = 'table'

export type MoodSettings = {
  levels: Readonly<Record<Layer, number>>
  spell: Range
  quiet: Range
  tune_chance: number
}

export const CRACKLE_LEVEL = 55

export const MOODS: Readonly<Record<Mood, MoodSettings>> = {
  table: {
    levels: { strings: 60, piano: 70, tune: 75 },
    spell: { least: 2, most: 3 },
    quiet: { least: 30, most: 55 },
    tune_chance: 0.45
  }
}
