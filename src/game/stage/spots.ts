import type { TableSpace } from './table-space'

export type Spot = { x: number; y: number }

export type SpotOptions = { has_loadout: boolean }

const LOADOUT_HEIGHT = 107

export function centreSpot(space: TableSpace, { has_loadout }: SpotOptions): Spot {
  const foot = has_loadout ? LOADOUT_HEIGHT : 0

  return {
    x: (space.width - space.sidebar) / 2,
    y: (space.height - foot) / 2
  }
}
