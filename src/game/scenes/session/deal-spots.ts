import { LARGE_CARD, largeCardScale } from '@/game/components/card-size'
import {
  centreSpot,
  footSpot,
  type Placement,
  type Spot,
  type SpotOptions,
  type TableSpace
} from '@/game/stage'
import { HAND_RISE } from './hand-spots'

export type DealSpot = 'above' | 'centre' | 'raised' | 'hand'

const DEALT_TILT = 2.5
const RISE = 24
const PLAY_BELOW_CENTRE = 240
const SMALLEST_TAP_STRIP = 44

export function dealPlacementOf(
  spot: DealSpot,
  space: TableSpace,
  options: SpotOptions
): Omit<Placement, 'depth'> {
  const scale = largeCardScale(space.width)
  const centre = { ...centreSpot(space, options), tilt: DEALT_TILT, scale }

  switch (spot) {
    case 'above':
      return { ...centre, y: -LARGE_CARD.height }
    case 'centre':
      return centre
    case 'raised':
      return { ...centre, y: centre.y - RISE, tilt: 0 }
    case 'hand':
      return { ...centre, y: openHandY(centre.y, scale) }
  }
}

function openHandY(centre_y: number, scale: number): number {
  const highest_tappable = SMALLEST_TAP_STRIP - (LARGE_CARD.height * scale) / 2

  return Math.max(centre_y - HAND_RISE, highest_tappable)
}

export function playSpot(space: TableSpace, options: SpotOptions): Spot {
  const { x, y } = centreSpot(space, options)
  const lowest = footSpot(space).y

  return { x, y: Math.min(y + PLAY_BELOW_CENTRE, lowest) }
}
