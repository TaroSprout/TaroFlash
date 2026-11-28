import { gsap } from 'gsap'
import { onWallClock, wallSeconds } from '@/utils/motion/wall-clock'

export const BUTTON_TAP_DURATION = 0.1

export const BUTTON_TAP_PEAK = 'peak'

type PopOptions = {
  /** Animate back to neutral after peaking. Total runtime stays `duration`. */
  yoyo?: boolean
  /** Seconds held at peak before the yoyo return. Yoyo-only. */
  hold?: number
  duration?: number
}

function addPop(timeline: gsap.core.Timeline, el: HTMLElement, duration: number) {
  timeline.to(el, { scale: 1.2, rotate: 3, duration, ease: 'expo.out' })
  timeline.addLabel(BUTTON_TAP_PEAK)
}

function addYoyo(timeline: gsap.core.Timeline, el: HTMLElement, duration: number, hold: number) {
  const step = duration * 0.5
  const held = wallSeconds(hold)

  timeline.to(el, { scale: 1.3, rotate: 3, duration: step, ease: 'back.out' })
  timeline.addLabel(BUTTON_TAP_PEAK, step + held)
  timeline.to(el, { scale: 1, rotate: 0, duration: step, ease: 'back.out(3)' }, `+=${held}`)
}

export function playButtonTap(el: HTMLElement, options: PopOptions = {}): gsap.core.Timeline {
  const { yoyo = false, hold = 0.1, duration = BUTTON_TAP_DURATION } = options
  const timeline = gsap.timeline()

  if (yoyo) addYoyo(timeline, el, duration, hold)
  else addPop(timeline, el, duration)

  timeline.set(el, { clearProps: 'transform,opacity' })

  return timeline
}

export function playButtonSweep(el: HTMLElement, duration = BUTTON_TAP_DURATION): gsap.core.Tween {
  const hold = gsap.to(el, { duration })

  return onWallClock(hold)
}
