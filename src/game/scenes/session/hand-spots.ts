import { HAND_ICON } from '@/game/components/hand-icon/size'
import { centreSpot, type Placement, type TableSpace } from '@/game/stage'
import { isNarrow, progressToDesktop } from './corner-spots'

type HandState = { is_open: boolean }

type HandCard = HandState & { index: number; count: number }

export const HAND_RISE = 271

const CARD_FROM_FOOT = 78.6
const DROP_PER_STEP = 1.5
const TILT_PER_STEP = 1.75

const UPRIGHT_SPACING = 99
const OPEN_DUO_SPACING = 87
const DESKTOP_SPACING = 118

const DIVIDER_FROM_FOOT = 187

const ICON_FROM_FOOT = 19
const ICON_FROM_RIGHT = 14
const NARROW_ICON_FROM_RIGHT = 8

const LEVEL = { tilt: 0, scale: 1, depth: 1 }

export function handCardPlacement(
  { index, count, is_open }: HandCard,
  space: TableSpace
): Placement {
  const step = index - (count - 1) / 2
  const x = centreSpot(space, { has_loadout: true }).x + step * spacingOf(space)
  const from_foot = CARD_FROM_FOOT - DROP_PER_STEP * step ** 2
  const y = footOf(space, { is_open }) - from_foot

  return { x, y, tilt: TILT_PER_STEP * step, scale: 1, depth: index + 1 }
}

export function dividerPlacement(space: TableSpace, { is_open }: HandState): Placement {
  const { x } = centreSpot(space, { has_loadout: true })

  return { ...LEVEL, x, y: footOf(space, { is_open }) - DIVIDER_FROM_FOOT }
}

export function handIconPlacement(
  space: TableSpace,
  { is_shown }: { is_shown: boolean }
): Placement {
  const from_right = isNarrow(space) ? NARROW_ICON_FROM_RIGHT : ICON_FROM_RIGHT
  const x = space.width - from_right - HAND_ICON.width / 2
  const shown_y = space.height - ICON_FROM_FOOT - HAND_ICON.height / 2

  return { ...LEVEL, x, y: is_shown ? shown_y : space.height + HAND_ICON.height }
}

function footOf({ height }: TableSpace, { is_open }: HandState): number {
  return is_open ? height : height + HAND_RISE
}

function spacingOf({ width, height }: TableSpace): number {
  if (height >= width) return UPRIGHT_SPACING

  return OPEN_DUO_SPACING + (DESKTOP_SPACING - OPEN_DUO_SPACING) * progressToDesktop(width)
}
