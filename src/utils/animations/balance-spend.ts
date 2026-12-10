import { gsap } from 'gsap'

const COUNTDOWN_DURATION = 0.35
const COUNTDOWN_STEPS = 5
const DIP_SCALE = 0.9
const DIP_DOWN = 0.15
const DIP_BACK = 0.35
const FLOATER_DRIFT = 20
const FLOATER_DURATION = 0.75

export function countDown(
  from: number,
  to: number,
  onStep: (value: number) => void
): gsap.core.Tween {
  const counter = { value: from }

  function step() {
    const value = Math.round(counter.value)

    onStep(value)
  }

  return gsap.to(counter, {
    value: to,
    duration: COUNTDOWN_DURATION,
    ease: `steps(${COUNTDOWN_STEPS})`,
    onUpdate: step
  })
}

export function dipPill(el: HTMLElement): gsap.core.Timeline {
  const timeline = gsap.timeline()

  timeline.to(el, { scale: DIP_SCALE, duration: DIP_DOWN, ease: 'out' })
  timeline.to(el, { scale: 1, duration: DIP_BACK, ease: 'out' })
  timeline.set(el, { clearProps: 'transform' })

  return timeline
}

export function driftFloater(el: HTMLElement, direction: 'down' | 'up' = 'down'): gsap.core.Tween {
  const drift = direction === 'up' ? -FLOATER_DRIFT : FLOATER_DRIFT

  return gsap.fromTo(
    el,
    { opacity: 1, y: 0 },
    {
      opacity: 0,
      y: drift,
      duration: FLOATER_DURATION,
      ease: 'out',
      immediateRender: false,
      clearProps: 'transform,opacity'
    }
  )
}
