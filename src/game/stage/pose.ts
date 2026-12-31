import { gsap } from 'gsap'
import { DURATIONS } from '@/utils/motion/vocabulary'
import type { Move, Placement } from './arrangement'

export type Pose = Omit<Placement, 'depth'>

export const POSE_KEYS = ['x', 'y', 'tilt', 'scale'] as const

export const DEFAULT_MOVE: Move = { duration: DURATIONS[300].s, ease: 'out' }

const CENTRED = { xPercent: -50, yPercent: -50 }

function poseOf({ x, y, tilt, scale }: Pose) {
  return { x, y, rotation: tilt, scale }
}

export function poseNow(el: HTMLElement): Pose {
  const read = gsap.getProperty(el) as (property: string) => number

  return { x: read('x'), y: read('y'), tilt: read('rotation'), scale: read('scale') }
}

export function place(el: HTMLElement, placement: Pose) {
  const pose = poseOf(placement)

  return gsap.set(el, { ...CENTRED, ...pose })
}

export function travel(el: HTMLElement, placement: Pose, { duration, ease, delay, onStart }: Move) {
  const pose = poseOf(placement)

  return gsap.to(el, { ...pose, duration, ease, delay, onStart })
}

export function mixPoses(from: Pose, to: Pose, share: number): Pose {
  const mix = (start: number, end: number) => start + (end - start) * share

  return {
    x: mix(from.x, to.x),
    y: mix(from.y, to.y),
    tilt: mix(from.tilt, to.tilt),
    scale: mix(from.scale, to.scale)
  }
}
