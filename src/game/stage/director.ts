import { gsap } from 'gsap'
import { useMotionStore } from '@/stores/motion'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { hasSameValues } from '@/utils/object'
import type { Arrangement, Placement } from './arrangement'

type Held = { placement: Placement; move: gsap.core.Animation }

const POSE_KEYS = ['x', 'y', 'tilt', 'scale'] as const

const CENTRED = { xPercent: -50, yPercent: -50 }

function poseOf({ x, y, tilt, scale }: Placement) {
  return { x, y, rotation: tilt, scale }
}

function place(el: HTMLElement, placement: Placement) {
  const pose = poseOf(placement)

  return gsap.set(el, { ...CENTRED, ...pose })
}

function defaultMove(el: HTMLElement, placement: Placement) {
  const pose = poseOf(placement)

  return gsap.to(el, { ...pose, duration: DURATIONS[300].s, ease: 'out' })
}

export function useDirector() {
  const motion = useMotionStore()
  const els = new Map<string, HTMLElement>()
  const held = new WeakMap<HTMLElement, Held>()

  function keepEl(id: string, el: unknown) {
    if (el instanceof HTMLElement) els.set(id, el)
    else els.delete(id)
  }

  function send(el: HTMLElement, placement: Placement) {
    const previous = held.get(el)

    if (previous && hasSameValues(previous.placement, placement, POSE_KEYS)) return

    previous?.move.kill()

    const travels = previous && !motion.prefers_reduced_motion
    const move = travels ? defaultMove(el, placement) : place(el, placement)

    held.set(el, { placement: { ...placement }, move })
  }

  function direct(arrangement: Arrangement) {
    for (const { id, placement } of arrangement) {
      const el = els.get(id)
      if (el) send(el, placement)
    }
  }

  return { keepEl, direct }
}
