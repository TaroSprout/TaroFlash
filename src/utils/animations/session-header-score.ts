import { gsap } from 'gsap'
import { driftFloater } from './balance-spend'
import { bumpCount } from './count-bump'

export type SweepSlot = {
  card: HTMLElement
  floater: HTMLElement
  fires: boolean
}

export const SWEEP_STEP = 0.18

const COUNT_STEP = 0.06
const COUNT_MAX = 0.9

function noPeak() {}

export function sweepLoadout(slots: readonly SweepSlot[]): gsap.core.Timeline {
  const timeline = gsap.timeline()

  slots.forEach(({ card, floater, fires }, slot) => {
    const at = slot * SWEEP_STEP

    timeline.to({}, { duration: SWEEP_STEP }, at)

    if (!fires) return

    const bump = bumpCount(card, noPeak)
    const drift = driftFloater(floater)

    timeline.add(bump, at)
    timeline.add(drift, at)
  })

  return timeline
}

export function countScore(
  from: number,
  to: number,
  onTick: (value: number) => void
): gsap.core.Tween {
  const counter = { value: from }
  const steps = Math.max(0, Math.floor(to) - Math.floor(from))
  const duration = Math.min(COUNT_MAX, steps * COUNT_STEP)
  let next = Math.floor(from) + 1

  function cross() {
    while (next <= counter.value) {
      onTick(next)
      next++
    }
  }

  return gsap.to(counter, { value: to, duration, ease: 'out', onUpdate: cross })
}

export function popFortune(
  el: HTMLElement,
  count: number,
  onPop: (pop: number) => void
): gsap.core.Timeline {
  const timeline = gsap.timeline()

  for (let pop = 0; pop < count; pop++) {
    const bump = bumpCount(el, () => onPop(pop))

    timeline.add(bump)
  }

  return timeline
}
