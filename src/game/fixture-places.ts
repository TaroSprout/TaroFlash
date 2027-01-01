import {
  COUNT_ICON_WIDTH,
  COUNT_KINDS,
  FORTUNE_ICON_HEIGHT,
  type CountKind
} from './components/count/icons'
import { COUNT_NUMBER_GAP, COUNT_NUMBER_HEIGHT, countNumberWidth } from './components/count/size'
import {
  POUCH_ART_LEFT,
  POUCH_SHADOW_BOTTOM,
  POUCH_SHADOW_LEFT,
  POUCH_SIZE
} from './components/pouch/size'
import type { Box } from './overlap'
import type { PouchSlide } from './pouch-slide'
import type { Obstacle, Spot, TableSpace } from './stage'
import type { SceneCounts, SceneLine } from './use-game'

type DrawnFixtures = { has_pouch: boolean; counts: SceneCounts | null; slid_down: number }

const POUCH_RIGHT = -65
const POUCH_TOP = -28
const POUCH_TOP_BESIDE_SIDEBAR = 58

const COUNT_ICONS_FROM_RIGHT = 24
const COUNT_BELOW_POUCH_TOP: Record<CountKind, number> = { beads: 170, fortune: 204 }

const EDGE_GAP = 8
const CARDS_GAP = 12
export const POUCH_GAP = 8
const LEAN = 2
const TIP_FROM_TOP = 7
const TIP_BELOW_CUTOUT = 2

function pouchTop({ sidebar }: TableSpace) {
  return sidebar > 0 ? POUCH_TOP_BESIDE_SIDEBAR : POUCH_TOP
}

export function pouchPlace(space: TableSpace) {
  return { right: `${POUCH_RIGHT}px`, top: `${pouchTop(space)}px` }
}

export function countPlace(kind: CountKind, space: TableSpace) {
  const right = COUNT_ICONS_FROM_RIGHT - COUNT_ICON_WIDTH / 2
  const top = pouchTop(space) + COUNT_BELOW_POUCH_TOP[kind]

  return { right: `${right}px`, top: `${top}px` }
}

function pouchLeft({ width }: TableSpace) {
  return width - POUCH_RIGHT - POUCH_SIZE + POUCH_ART_LEFT
}

export function pouchCorner(space: TableSpace): Spot {
  return {
    x: pouchLeft(space) - POUCH_ART_LEFT + POUCH_SHADOW_LEFT,
    y: pouchTop(space) + POUCH_SHADOW_BOTTOM
  }
}

export function pouchObstacle(space: TableSpace, slide: PouchSlide): Obstacle {
  const { x, y } = pouchCorner(space)

  return { left: x - POUCH_GAP, bottom: y + POUCH_GAP, ...slide }
}

function slidDown(box: Box, by: number): Box {
  return { ...box, top: box.top + by, bottom: box.bottom + by }
}

function pouchBox(space: TableSpace): Box {
  const top = pouchTop(space)
  const bottom = top + COUNT_BELOW_POUCH_TOP.fortune + FORTUNE_ICON_HEIGHT / 2

  return { left: pouchLeft(space), right: space.width, top, bottom }
}

function numberBox(kind: CountKind, count: number, space: TableSpace): Box {
  const icon_left = space.width - COUNT_ICONS_FROM_RIGHT - COUNT_ICON_WIDTH / 2
  const left = icon_left - COUNT_NUMBER_GAP - countNumberWidth(count)
  const middle = pouchTop(space) + COUNT_BELOW_POUCH_TOP[kind]
  const top = middle - COUNT_NUMBER_HEIGHT / 2

  return { left, right: space.width, top, bottom: top + COUNT_NUMBER_HEIGHT }
}

export function fixtureBoxes(space: TableSpace, drawn: DrawnFixtures): Box[] {
  const { has_pouch, counts, slid_down } = drawn
  const pouch_boxes = has_pouch ? [pouchBox(space)] : []
  const number_boxes = counts ? COUNT_KINDS.map((kind) => numberBox(kind, counts[kind], space)) : []

  return [...pouch_boxes, ...number_boxes].map((box) => slidDown(box, slid_down))
}

export function isOnPouch({ x, y }: Spot, space: TableSpace, slid_down: number): boolean {
  const { left, bottom } = pouchBox(space)

  return x >= left && y <= bottom + slid_down
}

function lineRight(space: TableSpace) {
  return pouchLeft(space) - POUCH_GAP - LEAN
}

export function lineMaxWidth(space: TableSpace) {
  return lineRight(space) - EDGE_GAP
}

export function linePlace(
  { over, cards_right }: Pick<SceneLine, 'over' | 'cards_right'>,
  space: TableSpace
) {
  const right = lineRight(space)
  const left = cards_right === undefined ? EDGE_GAP : Math.max(EDGE_GAP, cards_right + CARDS_GAP)
  const top = space.cutout > 0 ? space.cutout + TIP_BELOW_CUTOUT : TIP_FROM_TOP

  return {
    top: `${top}px`,
    transform: `translateX(min(max(${over}px - 50%, ${left}px), ${right}px - 100%))`
  }
}
