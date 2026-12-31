import type { CardSize } from './components/card-size'
import type { Placement } from './stage'

export type Box = { left: number; right: number; top: number; bottom: number }

type Point = { x: number; y: number }

const DEGREES_PER_HALF_TURN = 180

function turned({ x, y }: Point, angle: number): Point {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

function halfExtent(half: Point, angle: number): Point {
  const across = turned({ x: half.x, y: 0 }, angle)
  const down = turned({ x: 0, y: half.y }, angle)

  return {
    x: Math.abs(across.x) + Math.abs(down.x),
    y: Math.abs(across.y) + Math.abs(down.y)
  }
}

function isWithinReach(offset: Point, upright: Point, tilted: Point): boolean {
  return Math.abs(offset.x) < upright.x + tilted.x && Math.abs(offset.y) < upright.y + tilted.y
}

export function overlaps({ x, y, tilt, scale }: Placement, card: CardSize, box: Box): boolean {
  const angle = (tilt * Math.PI) / DEGREES_PER_HALF_TURN
  const card_half = { x: (card.width * scale) / 2, y: (card.height * scale) / 2 }
  const box_half = { x: (box.right - box.left) / 2, y: (box.bottom - box.top) / 2 }

  const offset = { x: (box.left + box.right) / 2 - x, y: (box.top + box.bottom) / 2 - y }
  const offset_from_card = turned(offset, -angle)
  const card_extent = halfExtent(card_half, angle)
  const box_extent = halfExtent(box_half, angle)

  return (
    isWithinReach(offset, box_half, card_extent) &&
    isWithinReach(offset_from_card, card_half, box_extent)
  )
}
