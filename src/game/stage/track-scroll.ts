import { onScopeDispose } from 'vue'
import type { Arrangement, Ride } from './arrangement'
import { rawHolding } from './raw-holding'
import { scrollSwipe } from './scroll-swipe'
import type { Track } from './track'

type Pull = { raw: number; distance: number }

type Scrolled = { track: Track; raw: number }

const SCROLL_REST_MS = 120

export function useTrackScroll(arrangement: () => Arrangement) {
  const swipe = scrollSwipe()

  let scroll_rest: ReturnType<typeof setTimeout> | undefined
  let scrolled: Scrolled | null = null

  onScopeDispose(stop)

  function scroll(event: WheelEvent) {
    const rides = ridesNow()
    const is_sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY)

    if (rides.length === 0 || !is_sideways) return

    event.preventDefault()

    const phase = swipe.read(event.deltaX)
    restOnceStill()

    if (phase !== 'leftover') pullBy(rides, event.deltaX)
    if (phase === 'letting-go') letScrollGo()
  }

  function pullBy(rides: Ride[], distance: number) {
    const { track } = rides[0]
    const raw = scrolled?.raw ?? track.hold()
    const next = rawAfter(rides, { raw, distance })

    scrolled = { track, raw: next }
    track.pullTo(next)
  }

  function letScrollGo() {
    const track = scrolled?.track
    scrolled = null

    if (ridesNow().some((ride) => ride.track === track)) track?.letGo()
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

  function ridesNow(): Ride[] {
    return arrangement().flatMap(({ ride }) => ride ?? [])
  }

  return { scroll, stop }
}

function rawAfter(rides: Ride[], { raw, distance }: Pull): number {
  const nearest = rides.reduce((best, ride) =>
    Math.abs(ride.stop - raw) < Math.abs(best.stop - raw) ? ride : best
  )
  const x = nearest.lookAt(raw).x - distance

  return rawHolding(nearest, { grip: 0, x })
}
