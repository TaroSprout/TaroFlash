import { gsap } from 'gsap'

const TILT_RANGE = 24
const TILT_PERSPECTIVE = 900
const TILT_FOLLOW = 0.06
const TILT_SETTLE = 0.5

export function tiltCard(el: HTMLElement, x: number, y: number) {
  const to = {
    rotationX: (0.5 - y) * TILT_RANGE,
    rotationY: (x - 0.5) * TILT_RANGE,
    transformPerspective: TILT_PERSPECTIVE,
    duration: TILT_FOLLOW,
    ease: 'none',
    overwrite: 'auto' as const
  }

  return gsap.to(el, to)
}

export function untiltCard(el: HTMLElement) {
  const to = {
    rotationX: 0,
    rotationY: 0,
    duration: TILT_SETTLE,
    ease: 'out',
    overwrite: 'auto' as const,
    clearProps: 'transform'
  }

  return gsap.to(el, to)
}
