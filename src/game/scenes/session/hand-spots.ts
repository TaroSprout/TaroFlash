import { HAND_ICON } from '@/game/components/hand-icon/size'
import { centreSpot, type Row, type RowPosition, type TableSpace } from '@/game/stage'
import { clamp } from '@/utils/clamp'
import { isNarrow, progressToDesktop } from './corner-spots'

export type Look = (at: RowPosition) => ReturnType<Row['lookAt']>

type HandCard = { index: number; count: number }

export const HAND_RISE = 271
export const HAND_DEPTH = 1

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

const LEVEL = { tilt: 0, scale: 1 }

export function handCardLook({ index, count }: HandCard, space: TableSpace): Look {
  const step = index - (count - 1) / 2
  const x = centreSpot(space, { has_loadout: true }).x + step * spacingOf(space)
  const from_foot = CARD_FROM_FOOT - DROP_PER_STEP * step ** 2
  const tilt = TILT_PER_STEP * step

  return ({ y }) => ({ x, y: footAt(space, y) - from_foot, tilt, scale: 1 })
}

export function dividerLook(space: TableSpace): Look {
  const { x } = centreSpot(space, { has_loadout: true })

  return ({ y }) => ({ ...LEVEL, x, y: footAt(space, y) - DIVIDER_FROM_FOOT })
}

export function handIconLook(space: TableSpace): Look {
  const from_right = isNarrow(space) ? NARROW_ICON_FROM_RIGHT : ICON_FROM_RIGHT
  const x = space.width - from_right - HAND_ICON.width / 2
  const shown_y = space.height - ICON_FROM_FOOT - HAND_ICON.height / 2
  const drop = space.height + HAND_ICON.height - shown_y

  return ({ y }) => ({ ...LEVEL, x, y: shown_y + drop * clamp(y, 0, 1) })
}

function footAt({ height }: TableSpace, opened: number): number {
  return height + HAND_RISE * (1 - opened)
}

function spacingOf({ width, height }: TableSpace): number {
  if (height >= width) return UPRIGHT_SPACING

  return OPEN_DUO_SPACING + (DESKTOP_SPACING - OPEN_DUO_SPACING) * progressToDesktop(width)
}
