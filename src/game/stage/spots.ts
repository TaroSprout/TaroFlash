import type { TableSpace } from './table-space'

export type Spot = { x: number; y: number }

export type SpotOptions = { has_loadout: boolean }

const LOADOUT_HEIGHT = 107
const FOOT_SPOT_FROM_EDGE = 64

export function centreSpot(space: TableSpace, { has_loadout }: SpotOptions): Spot {
  const foot = has_loadout ? LOADOUT_HEIGHT : 0

  return {
    x: middleAcross(space),
    y: (space.height - foot) / 2
  }
}

export function footSpot(space: TableSpace): Spot {
  return { x: middleAcross(space), y: space.height - FOOT_SPOT_FROM_EDGE }
}

function middleAcross({ width, sidebar }: TableSpace): number {
  return (width - sidebar) / 2
}
