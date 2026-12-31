import { onScopeDispose } from 'vue'
import type { Axis, Row } from './arrangement'
import { rawAfter, trackAlong, tracksOf } from './row-geometry'
import { scrollAxis } from './scroll-axis'
import { scrollSwipe } from './scroll-swipe'
import type { Track } from './track'
import { pixelsScrolled } from './wheel-pixels'

type Scrolled = { track: Track; raw: number }

type Pull = { axis: Axis; track: Track; distance: number }

const SCROLL_REST_MS = 120

export function useTrackScroll(row: () => Row | null) {
  const swipes = { x: scrollSwipe(), y: scrollSwipe() }
  const scroll_axis = scrollAxis((axis) => swipes[axis].hasLetGo())

  let scroll_rest: ReturnType<typeof setTimeout> | undefined
  let scrolled: Scrolled | null = null

  onScopeDispose(stop)

  function scroll(event: WheelEvent) {
    const offered = row()

    if (!offered || event.ctrlKey) return

    const pixels = pixelsScrolled(event)
    const axis = scroll_axis.read(pixels)
    const track = trackAlong(offered, axis)

    restOnceStill()

    if (!track) return

    event.preventDefault()

    const distance = pixels[axis]

    if (distance === 0) return

    const phase = swipes[axis].read(distance)

    if (phase !== 'leftover') pullBy(offered, { axis, track, distance })
    if (phase === 'letting-go') letScrollGo()
  }

  function pullBy(offered: Row, { axis, track, distance }: Pull) {
    const raw = scrolled?.track === track ? scrolled.raw : track.hold()
    const next = rawAfter(offered, axis, { raw, distance })

    scrolled = { track, raw: next }
    track.pullTo(next)
  }

  function letScrollGo() {
    const offered = row()
    const track = scrolled?.track
    scrolled = null

    if (track && offered && tracksOf(offered).includes(track)) track.letGo()
  }

  function restOnceStill() {
    clearTimeout(scroll_rest)

    scroll_rest = setTimeout(() => {
      restart()
      letScrollGo()
    }, SCROLL_REST_MS)
  }

  function stop() {
    clearTimeout(scroll_rest)
    restart()
    scrolled = null
  }

  function restart() {
    swipes.x.restart()
    swipes.y.restart()
    scroll_axis.restart()
  }

  return { scroll, stop }
}
