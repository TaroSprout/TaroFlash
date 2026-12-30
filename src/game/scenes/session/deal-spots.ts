import { LARGE_CARD } from '@/game/components/card-size'
import {
  centreSpot,
  footSpot,
  type Placement,
  type Spot,
  type SpotOptions,
  type TableSpace
} from '@/game/stage'

export type DealSpot = 'above' | 'centre' | 'raised' | 'played'

const DEALT_TILT = 2.5
const RISE = 24
const PLAY_BELOW_CENTRE = 240

export function dealPlacementOf(
  spot: DealSpot,
  space: TableSpace,
  options: SpotOptions
): Omit<Placement, 'depth'> {
  const centre = { ...centreSpot(space, options), tilt: DEALT_TILT, scale: 1 }

  switch (spot) {
    case 'above':
      return { ...centre, y: -LARGE_CARD.height }
    case 'centre':
      return centre
    case 'raised':
      return { ...centre, y: centre.y - RISE, tilt: 0 }
    case 'played':
      return { ...centre, x: 0, y: -LARGE_CARD.height, tilt: 0 }
  }
}

export function playSpot(space: TableSpace, options: SpotOptions): Spot {
  const { x, y } = centreSpot(space, options)
  const lowest = footSpot(space).y

  return { x, y: Math.min(y + PLAY_BELOW_CENTRE, lowest) }
}
