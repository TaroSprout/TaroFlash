import { gsap } from 'gsap'

const BURST_SCALE = 1.6
const BAR_SCALE = 1.8
const BURST_RISE = 0.16
const BURST_FALL = 0.32

export function burstTarget(mark: HTMLElement, bar?: HTMLElement): gsap.core.Timeline {
  const timeline = gsap.timeline()

  timeline.fromTo(mark, { scale: 1 }, { scale: BURST_SCALE, duration: BURST_RISE, ease: 'out' })
  timeline.to(mark, { scale: 1, duration: BURST_FALL, ease: 'spring' })
  timeline.set(mark, { clearProps: 'transform' })

  if (!bar) return timeline

  timeline.fromTo(bar, { scaleY: 1 }, { scaleY: BAR_SCALE, duration: BURST_RISE, ease: 'out' }, 0)
  timeline.to(bar, { scaleY: 1, duration: BURST_FALL, ease: 'in-out' }, BURST_RISE)
  timeline.set(bar, { clearProps: 'transform' })

  return timeline
}
