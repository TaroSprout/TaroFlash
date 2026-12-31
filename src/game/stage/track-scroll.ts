import { onScopeDispose } from 'vue'
import type { Row } from './arrangement'
import { rawAfter } from './row-geometry'
import { scrollSwipe } from './scroll-swipe'
import type { Track } from './track'

type Scrolled = { track: Track; raw: number }

const SCROLL_REST_MS = 120

export function useTrackScroll(row: () => Row | null) {
  const swipe = scrollSwipe()

  let scroll_rest: ReturnType<typeof setTimeout> | undefined
  let scrolled: Scrolled | null = null

  onScopeDispose(stop)

  function scroll(event: WheelEvent) {
    const offered = row()
    const is_sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY)

    if (!offered || !is_sideways) return

    event.preventDefault()

    const phase = swipe.read(event.deltaX)
    restOnceStill()

    if (phase !== 'leftover') pullBy(offered, event.deltaX)
    if (phase === 'letting-go') letScrollGo()
  }

  function pullBy(offered: Row, distance: number) {
    const { track } = offered
    const raw = scrolled?.track === track ? scrolled.raw : track.hold()
    const next = rawAfter(offered, { raw, distance })

    scrolled = { track, raw: next }
    track.pullTo(next)
  }

  function letScrollGo() {
    const track = scrolled?.track
    scrolled = null

    if (row()?.track === track) track?.letGo()
  }

  function restOnceStill() {
    clearTimeout(scroll_rest)

    scroll_rest = setTimeout(() => {
      swipe.restart()
      letScrollGo()
    }, SCROLL_REST_MS)
  }

  function stop() {
    clearTimeout(scroll_rest)
    swipe.restart()
    scrolled = null
  }

  return { scroll, stop }
}
