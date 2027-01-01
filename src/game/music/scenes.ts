import type { Range } from './chance'
import type { Layer } from './note'

export type MusicScene = 'table'

export type SceneSettings = {
  levels: Readonly<Record<Layer, number>>
  spell: Range
  quiet: Range
  tune_chance: number
}

export const CRACKLE_LEVEL = 55

export const SCENES: Readonly<Record<MusicScene, SceneSettings>> = {
  table: {
    levels: { strings: 60, piano: 70, tune: 75 },
    spell: { least: 2, most: 3 },
    quiet: { least: 30, most: 55 },
    tune_chance: 0.45
  }
}
