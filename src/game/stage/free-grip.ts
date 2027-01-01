import { gsap } from 'gsap'
import { coast, stopAfter } from './coast'
import type { Grip, Gripped, GripMoves, Landing } from './grip'
import { DEFAULT_MOVE } from './pose'
import { recentSpeed } from './recent-speed'

type FreeOptions = { swipeAfter?: () => number }

export function freely({ swipeAfter }: FreeOptions = {}): Grip {
  return {
    lag: 0,
    scrolling: { notch: 'pulls', holds_still_ms: 0 },
    take: (gripped) => takeFreely(gripped, swipeAfter)
  }
}

function takeFreely(
  { position, selection, onMove }: Gripped,
  swipeAfter?: () => number
): GripMoves {
  const { selected_stop, lastStop } = selection
  const recent = recentSpeed()

  let held_from = 0
  let started_on = 0

  function grab(): null {
    const raw = position.raw()

    held_from = raw
    started_on = position.stopAhead()
    recent.restart()
    recent.note(raw)

    return null
  }

  function pullTo(raw: number): null {
    recent.note(raw)
    position.from_selected = raw - selected_stop.value
    onMove()

    return null
  }

  function letGo(): Landing {
    const speed = recent.read()
    const release = {
      raw: position.raw(),
      speed,
      held_from,
      started_on,
      selected_stop: selected_stop.value,
      last_stop: lastStop()
    }
    const stop = stopAfter(release, swipeAfter?.())

    return { stop, settle: () => coast({ position, speed, onMove }) }
  }

  function settleOn(stop: number): Landing {
    return { stop, settle: glide }
  }

  function glide() {
    if (position.isAtRest()) return sit()

    return gsap.to(position, { from_selected: 0, ...DEFAULT_MOVE, onUpdate: onMove })
  }

  function sit(): null {
    position.from_selected = 0

    return null
  }

  return { grab, pullTo, letGo, settleOn }
}
