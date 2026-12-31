const FALLS_TO_LET_GO = 3
const RISES_BY = { times: 1.25, plus: 1 }
const FALLEN_TO = 0.8
const SMALLEST_SWIPE = 5
const PICKS_UP = { times: 1.5, plus: 5, events: 2 }

export function scrollMomentum() {
  let last = 0
  let peak = 0
  let falls = 0
  let rises = 0
  let quietest: number | null = null

  function restart() {
    last = 0
    peak = 0
    falls = 0
    rises = 0
    quietest = null
  }

  function note(size: number) {
    if (quietest !== null) {
      quietest = Math.min(quietest, size)

      return
    }

    falls = fallsAfter(size)
    last = size
    peak = Math.max(peak, size)

    if (isDyingDown(size)) quietest = size
  }

  function fallsAfter(size: number): number {
    if (size < last) return falls + 1

    return size > last * RISES_BY.times + RISES_BY.plus ? 0 : falls
  }

  function isDyingDown(size: number): boolean {
    return peak >= SMALLEST_SWIPE && falls >= FALLS_TO_LET_GO && size < peak * FALLEN_TO
  }

  function isPickedUpBy(size: number): boolean {
    const is_louder = quietest !== null && size > quietest * PICKS_UP.times + PICKS_UP.plus

    rises = is_louder ? rises + 1 : 0

    return rises >= PICKS_UP.events
  }

  function hasLetGo(): boolean {
    return quietest !== null
  }

  return { restart, note, isPickedUpBy, hasLetGo }
}
