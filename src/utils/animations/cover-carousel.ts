import { gsap } from 'gsap'
import { wallSeconds } from '@/utils/motion/wall-clock'

const HOLD_DURATION = 1.4
const FLIP_DURATION = 0.5
const FLIP_PERSPECTIVE = 800

/**
 * One beat of a deck cover cycling through the covers inside it — a pause,
 * then a half-turn.
 *
 * @param onMidpoint - Swap the displayed cover here, the frame where the card
 *   is edge-on and the change can't be seen.
 */
export function cycleCoverCard(el: HTMLElement, onMidpoint: () => void): gsap.core.Timeline {
  const tl = gsap.timeline()
  const hold = wallSeconds(HOLD_DURATION)

  // Set perspective before any rotation, never alongside it, or the first flip squishes flat.
  tl.set(el, { transformPerspective: FLIP_PERSPECTIVE })
  tl.to(el, { duration: hold })
  tl.to(el, {
    rotateY: 90,
    duration: FLIP_DURATION / 2,
    ease: 'power2.in',
    onComplete: onMidpoint
  })
  tl.set(el, { rotateY: -90 })
  tl.to(el, { rotateY: 0, duration: FLIP_DURATION / 2, ease: 'power2.out' })

  return tl
}

/** Clears the carousel's transform so the card sits flat when cycling stops. */
export function resetCoverCard(el: HTMLElement) {
  gsap.set(el, { clearProps: 'rotateY,transformPerspective' })
}
