import { gsap } from 'gsap'
import { useMotionStore } from '@/stores/motion'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { hasSameValues } from '@/utils/object'
import type { Arrangement, Placement } from './arrangement'

type Pose = Omit<Placement, 'depth'>

type Held = { placement: Pose; move: gsap.core.Animation }

type Carried = { el: HTMLElement; from: Pose }

export type Director = ReturnType<typeof useDirector>

const POSE_KEYS = ['x', 'y', 'tilt', 'scale'] as const

const CENTRED = { xPercent: -50, yPercent: -50 }

function poseOf({ x, y, tilt, scale }: Pose) {
  return { x, y, rotation: tilt, scale }
}

function poseNow(el: HTMLElement): Pose {
  const read = gsap.getProperty(el) as (property: string) => number

  return { x: read('x'), y: read('y'), tilt: read('rotation'), scale: read('scale') }
}

function place(el: HTMLElement, placement: Pose) {
  const pose = poseOf(placement)

  return gsap.set(el, { ...CENTRED, ...pose })
}

function defaultMove(el: HTMLElement, placement: Pose) {
  const pose = poseOf(placement)

  return gsap.to(el, { ...pose, duration: DURATIONS[300].s, ease: 'out' })
}

export function useDirector() {
  const motion = useMotionStore()
  const els = new Map<string, HTMLElement>()
  const held = new WeakMap<HTMLElement, Held>()

  let carried: Carried | null = null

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
      if (el && el !== carried?.el) send(el, placement)
    }
  }

  function pickUp(id: string) {
    const el = els.get(id)

    if (!el) return

    held.get(el)?.move.kill()
    carried = { el, from: poseNow(el) }
    carry(0, 0)
  }

  function carry(dx: number, dy: number) {
    if (!carried) return

    const { el, from } = carried
    const placement = { ...from, x: from.x + dx, y: from.y + dy }
    const move = place(el, placement)

    held.set(el, { placement, move })
  }

  function letGo(arrangement: Arrangement) {
    if (!carried) return

    carried = null
    direct(arrangement)
  }

  return { keepEl, direct, pickUp, carry, letGo }
}
