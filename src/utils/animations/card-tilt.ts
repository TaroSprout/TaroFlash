import { gsap } from 'gsap'

const TILT_RANGE = 12
const TILT_PERSPECTIVE = 900
const TILT_FOLLOW = 0.45
const TILT_SETTLE = 0.5

export function tiltCard(el: HTMLElement, x: number, y: number) {
  const to = {
    rotationX: (0.5 - y) * TILT_RANGE,
    rotationY: (x - 0.5) * TILT_RANGE,
    '--card-lean-x': (x - 0.5) * 2,
    '--card-lean-y': (y - 0.5) * 2,
    transformPerspective: TILT_PERSPECTIVE,
    duration: TILT_FOLLOW,
    ease: 'out',
    overwrite: 'auto' as const
  }

  return gsap.to(el, to)
}

export function untiltCard(el: HTMLElement) {
  const to = {
    rotationX: 0,
    rotationY: 0,
    '--card-lean-x': 0,
    '--card-lean-y': 0,
    duration: TILT_SETTLE,
    ease: 'out',
    overwrite: 'auto' as const,
    clearProps: 'transform,--card-lean-x,--card-lean-y'
  }

  return gsap.to(el, to)
}
