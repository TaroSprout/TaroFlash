import type { Feel } from './feel'
import type { Grip, Gripped, GripMoves, Landing } from './grip'
import { springHome } from './landing-spring'
import { slotPull } from './slot-pull'

const HELD_STILL_MS = 600

export function inSlots(feel: Feel): Grip {
  return {
    lag: feel.lag,
    scrolling: { notch: 'steps', holds_still_ms: HELD_STILL_MS },
    take: (gripped) => takeInSlots(feel, gripped)
  }
}

function takeInSlots(feel: Feel, { position, selection, onMove }: Gripped): GripMoves {
  const { selected_stop, lastStop } = selection
  const pull = slotPull(feel, isLast)

  let away = 0
  let moving_at = 0

  function isLast(way: number): boolean {
    const next = selected_stop.value + way

    return next < 0 || next > lastStop()
  }

  function grab(): Landing {
    const raw = position.raw()
    const next = position.stopAhead()

    pull.grab(raw)

    return springInto(next)
  }

  function pullTo(raw: number): Landing | null {
    const way = pull.pullTo(raw)

    if (way === 0 || isLast(way)) return lean()

    pull.giveWay()

    return springInto(selected_stop.value + way)
  }

  function letGo(): Landing {
    const speed = pull.speed()
    const stop = selected_stop.value + pull.stopsCarried(speed)

    pull.release()

    return springInto(stop, speed)
  }

  function settleOn(stop: number): Landing {
    pull.release()

    return springInto(stop)
  }

  function lean(): null {
    draw()

    return null
  }

  function springInto(stop: number, speed?: number): Landing {
    return { stop, settle: () => spring(speed ?? moving_at) }
  }

  function spring(speed: number) {
    away = position.from_selected
    moving_at = 0

    if (away === 0) return null

    return springHome({ from: away, speed, snap: feel.snap, onMove: moveAway })
  }

  function moveAway(next: number, speed: number) {
    away = next
    moving_at = speed
    draw()
  }

  function draw() {
    position.from_selected = away + pull.offset()
    onMove()
  }

  return { grab, pullTo, letGo, settleOn }
}
