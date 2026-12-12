import { gsap } from 'gsap'
import { onWallClock, wallSeconds } from '@/utils/motion/wall-clock'

const STAMP_DURATION = 0.3
const STAMP_FROM = { scale: 2.6, opacity: 0 }
const PRESS_DEPTH = 14
const PRESS_DURATION = 0.08
const PRESS_RECOVER = 0.45
const STAMPED_HOLD = 0.6
const LANDED_HOLD = 0.5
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

export type RoundPathMotionOptions = {
  instant?: boolean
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
  if (press && !instant) {
    const pressed = pressRoundCard(press)

    timeline.add(pressed)
  }
  timeline.to({}, { duration: stamped })

  return timeline
}

function pressRoundCard(el: HTMLElement): gsap.core.Timeline {
  const dipped = { y: PRESS_DEPTH, '--round-lift': 0.4 }
  const lifted = { y: 0, '--round-lift': 1, clearProps: 'transform' }

  return gsap
    .timeline()
    .to(el, { ...dipped, duration: PRESS_DURATION, ease: 'out' })
    .to(el, { ...lifted, duration: PRESS_RECOVER, ease: 'spring' })
}

export function beforeRoundHit(then: () => void): gsap.core.Tween {
  const hold = gsap.delayedCall(HIT_HOLD, then)

  return onWallClock(hold)
}

export function hitRoundCard(el: HTMLElement): gsap.core.Timeline {
  const timeline = gsap.timeline()

  timeline.to(el, { ...HIT_KICK, duration: HIT_KICK_DURATION, ease: 'power4.out' })
  for (const wobble of HIT_WOBBLES) {
    timeline.to(el, { ...wobble, duration: HIT_WOBBLE_DURATION, ease: 'sine.inOut' })
  }
  timeline.set(el, { clearProps: 'transform,transformOrigin' })

  return timeline
}
