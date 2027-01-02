import { LARGE_CARD, largeCardScale } from '@/game/components/card-size'
import {
  centreSpot,
  footSpot,
  mixPoses,
  type Placement,
  type Spot,
  type SpotOptions,
  type TableSpace
} from '@/game/stage'
import { clamp } from '@/utils/clamp'
import { isMobile } from './corner-spots'
import { HAND_RISE, type Look } from './hand-spots'

type TableSpot = Omit<Placement, 'depth'>

const DEALT_TILT = 2.5
const RISE = 24
const PLAY_BELOW_CENTRE = 240
const SMALLEST_TAP_STRIP = 44
const OPEN_ASIDE = 59
const ASIDE_BY = 0.25

export function aboveTable(space: TableSpace, options: SpotOptions): TableSpot {
  return { ...restingSpot(space, options), y: -LARGE_CARD.height }
}

export function dealtLook(space: TableSpace, options: SpotOptions): Look {
  const centre = restingSpot(space, options)
  const raised = { ...centre, y: centre.y - RISE, tilt: 0 }
  const above_hand = { ...centre, y: openHandY(centre.y, centre.scale) }
  const aside = isMobile(space) ? OPEN_ASIDE : 0

  return ({ x, y }) => {
    const opened = clamp(y, 0, 1)
    const on_table = mixPoses(centre, raised, x)
    const look = mixPoses(on_table, above_hand, opened)
    const moved_aside = aside * Math.min(opened / ASIDE_BY, 1)
    const stretched = (y - opened) * HAND_RISE

    return { ...look, x: look.x - moved_aside, y: look.y - stretched }
  }
}

function restingSpot(space: TableSpace, options: SpotOptions): TableSpot {
  const spot = centreSpot(space, options)

  return { ...spot, tilt: DEALT_TILT, scale: largeCardScale(space.width) }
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
