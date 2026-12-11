import { gsap } from 'gsap'
import { onWallClock, wallSeconds } from '@/utils/motion/wall-clock'
import { DURATIONS, TRAVEL } from '@/utils/motion/vocabulary'

const LIFT_DURATION = DURATIONS[300].s
const DROP_DURATION = DURATIONS[150].s
const SHOW_DURATION = DURATIONS[200].s
const LIFT_DISTANCE = 36
const STAMP_DURATION = 0.3
const STAMP_FROM = { scale: 2.6, opacity: 0 }
const PRESS_DEPTH = 14
const PRESS_DURATION = 0.08
const PRESS_RECOVER = 0.45
const STAMPED_HOLD = 0.6

const LANDED_HOLD = 0.5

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

export type StampOptions = RoundPathMotionOptions & {
  press?: HTMLElement | null
  onImpact?: () => void
}

export function stampRoundCheck(
  el: HTMLElement,
  { instant = false, press = null, onImpact }: StampOptions = {}
): gsap.core.Timeline {
  gsap.killTweensOf(el)

  const landed = instant ? 0 : wallSeconds(LANDED_HOLD)
  const stamped = instant ? 0 : wallSeconds(STAMPED_HOLD)
  const timeline = gsap.timeline()

  timeline.set(el, STAMP_FROM)
  timeline.to(el, {
    scale: 1,
    opacity: 1,
    duration: instant ? 0 : STAMP_DURATION,
    delay: landed,
    ease: 'power3.in',
    clearProps: 'transform,opacity'
  })
  if (onImpact) timeline.call(onImpact)
  if (press && !instant) timeline.add(pressRoundCard(press))
  timeline.to({}, { duration: stamped })

  return timeline
}

function pressRoundCard(el: HTMLElement): gsap.core.Timeline {
  const dipped = { y: -LIFT_DISTANCE + PRESS_DEPTH, '--round-lift': 0.4 }
  const lifted = { y: -LIFT_DISTANCE, '--round-lift': 1 }

  return gsap
    .timeline()
    .to(el, { ...dipped, duration: PRESS_DURATION, ease: 'out' })
    .to(el, { ...lifted, duration: PRESS_RECOVER, ease: 'spring' })
}

export function beforeRoundHit(then: () => void): gsap.core.Tween {
  return heldFor(HIT_HOLD, then)
}

function heldFor(seconds: number, then: () => void): gsap.core.Tween {
  const hold = gsap.delayedCall(seconds, then)

  return onWallClock(hold)
}

const HIT_HOLD = 0.9
const HIT_KICK = { x: -14, y: 6, rotation: 3, scale: 0.93, transformOrigin: '50% 50%' }
const HIT_KICK_DURATION = 0.07
const HIT_WOBBLES = [
  { x: 8, y: -2, rotation: -2, scale: 1 },
  { x: -4, y: 0, rotation: 1 },
  { x: 2, rotation: -0.5 },
  { x: 0, rotation: 0 }
]
const HIT_WOBBLE_DURATION = 0.11

export function hitRoundCard(el: HTMLElement): gsap.core.Timeline {
  const timeline = gsap.timeline()

  timeline.to(el, { ...HIT_KICK, duration: HIT_KICK_DURATION, ease: 'power4.out' })
  for (const wobble of HIT_WOBBLES) {
    timeline.to(el, { ...wobble, duration: HIT_WOBBLE_DURATION, ease: 'sine.inOut' })
  }
  timeline.set(el, { clearProps: 'transform,transformOrigin' })

  return timeline
}
