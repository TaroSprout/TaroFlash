import { gsap } from 'gsap'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'

const LIFT_DURATION = DURATIONS[300].s
const DROP_DURATION = DURATIONS[150].s
const SHOW_DURATION = DURATIONS[200].s
const LIFT_DISTANCE = 36

export type RoundPathMotionOptions = {
  instant?: boolean
}

export function liftRoundCard(
  el: HTMLElement,
  { instant = false }: RoundPathMotionOptions = {}
): gsap.core.Tween {
  gsap.killTweensOf(el)

  return gsap.to(el, {
    y: -LIFT_DISTANCE,
    '--round-lift': 1,
    duration: instant ? 0 : LIFT_DURATION,
    ease: 'spring'
  })
}

export function dropRoundCard(
  el: HTMLElement,
  { instant = false }: RoundPathMotionOptions = {}
): gsap.core.Tween {
  gsap.killTweensOf(el)

  return gsap.to(el, {
    y: 0,
    '--round-lift': 0,
    duration: instant ? 0 : DROP_DURATION,
    ease: 'out',
    clearProps: 'transform'
  })
}

export function showRoundLine(
  el: HTMLElement,
  { instant = false }: RoundPathMotionOptions = {}
): gsap.core.Tween {
  const from = { opacity: 0, y: TRAVEL[8] }
  const to = {
    opacity: 1,
    y: 0,
    duration: instant ? 0 : SHOW_DURATION,
    ease: 'out',
    clearProps: 'transform'
  }

  gsap.killTweensOf(el)

  return gsap.fromTo(el, from, to)
}

export function hideRoundLine(
  el: HTMLElement,
  { instant = false }: RoundPathMotionOptions = {}
): gsap.core.Tween {
  gsap.killTweensOf(el)

  return gsap.to(el, {
    opacity: 0,
    y: TRAVEL[8],
    duration: instant ? 0 : DROP_DURATION,
    ease: 'out'
  })
}
