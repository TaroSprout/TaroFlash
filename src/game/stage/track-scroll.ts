import { onScopeDispose } from 'vue'
import type { Axis, Row } from './arrangement'
import { trackAlong } from './row-geometry'
import { scrollAxis } from './scroll-axis'
import { scrollPull } from './scroll-pull'
import { scrollSwipe } from './scroll-swipe'
import type { Track } from './track'
import { pixelsScrolled } from './wheel-pixels'

type Scrolled = { axis: Axis; track: Track; distance: number }

type Timer = ReturnType<typeof setTimeout>

const SCROLL_REST_MS = 120

export function useTrackScroll(row: () => Row | null) {
  const swipes = { x: scrollSwipe(), y: scrollSwipe() }
  const scroll_axis = scrollAxis((axis) => swipes[axis].hasLetGo())
  const pull = scrollPull(row)

  let scroll_rest: Timer | undefined
  let held_still: Timer | undefined

  onScopeDispose(stop)

  function scroll(event: WheelEvent) {
    const offered = row()

    if (!offered || event.ctrlKey) return

    const pixels = pixelsScrolled(event)
    const axis = scroll_axis.read(pixels)
    const track = trackAlong(offered, axis)

    waitForRest(track)

    if (!track) return

    event.preventDefault()

    const distance = pixels[axis]

    if (distance !== 0) move(offered, { axis, track, distance })
  }

  function move(offered: Row, { axis, track, distance }: Scrolled) {
    const swipe = swipes[axis]
    const asked = swipe.read(distance, track.scrolling.notch)

    if (asked.does === 'nothing') return
    if (asked.does === 'step') return pull.step(track, asked.by)

    const has_given = pull.pullBy(offered, { axis, track, distance })

    if (has_given) swipe.gaveWay()
    else if (asked.does === 'let-go') pull.letGo()
  }

  function waitForRest(track: Track | null) {
    clearTimers()

    const holds_still_ms = track?.scrolling.holds_still_ms ?? 0
    const lets_go_after = Math.max(SCROLL_REST_MS, holds_still_ms)

    scroll_rest = setTimeout(restart, SCROLL_REST_MS)
    held_still = setTimeout(pull.letGo, lets_go_after)
  }

  function stop() {
    clearTimers()
    restart()
    pull.forget()
  }

  function clearTimers() {
    clearTimeout(scroll_rest)
    clearTimeout(held_still)
  }

  function restart() {
    swipes.x.restart()
    swipes.y.restart()
    scroll_axis.restart()
  }

  return { scroll, stop }
}
