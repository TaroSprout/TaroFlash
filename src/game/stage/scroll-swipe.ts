type SwipePhase = 'pulling' | 'letting-go' | 'leftover'

const FALLS_IN_A_ROW = 3
const FALLEN_TO = 0.8
const SMALLEST_SWIPE = 8
const PICKS_UP = { times: 1.5, plus: 3 }

export function scrollSwipe() {
  let way = 0
  let last = 0
  let peak = 0
  let falls = 0
  let quietest: number | null = null

  function restart() {
    way = 0
    last = 0
    peak = 0
    falls = 0
    quietest = null
  }

  function read(distance: number): SwipePhase {
    const size = Math.abs(distance)

    if (Math.sign(distance) !== way || isPickingUp(size)) restart()

    way = Math.sign(distance)

    if (quietest !== null) {
      quietest = Math.min(quietest, size)

      return 'leftover'
    }

    falls = size < last ? falls + 1 : 0
    last = size
    peak = Math.max(peak, size)

    if (!isDyingDown(size)) return 'pulling'

    quietest = size

    return 'letting-go'
  }

  function isPickingUp(size: number): boolean {
    return quietest !== null && size > quietest * PICKS_UP.times + PICKS_UP.plus
  }

  function isDyingDown(size: number): boolean {
    return peak >= SMALLEST_SWIPE && falls >= FALLS_IN_A_ROW && size < peak * FALLEN_TO
  }

  function hasLetGo(): boolean {
    return quietest !== null
  }

  return { restart, read, hasLetGo }
}
