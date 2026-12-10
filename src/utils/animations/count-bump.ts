import { gsap } from 'gsap'

const BUMP_SCALE = 1.15
export const BUMP_RISE = 0.07
const BUMP_FALL = 0.11

export function bumpCount(el: HTMLElement, onPeak: () => void): gsap.core.Timeline {
  const timeline = gsap.timeline()

  timeline.to(el, { scale: BUMP_SCALE, duration: BUMP_RISE, ease: 'out' })
  timeline.call(onPeak)
  timeline.to(el, { scale: 1, duration: BUMP_FALL, ease: 'in-out' })
  timeline.set(el, { clearProps: 'transform' })

  return timeline
}
