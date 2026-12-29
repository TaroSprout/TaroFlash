export type SwipeDirection = 'left' | 'right' | 'up' | 'down'

const SWIPE_DISTANCE = 50

export function swipeDirection(dx: number, dy: number): SwipeDirection | null {
  const horizontal = Math.abs(dx)
  const vertical = Math.abs(dy)

  if (Math.max(horizontal, vertical) <= SWIPE_DISTANCE) return null
  if (horizontal >= vertical) return dx > 0 ? 'right' : 'left'

  return dy > 0 ? 'down' : 'up'
}
