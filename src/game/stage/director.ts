import { gsap } from 'gsap'
import { useMotionStore } from '@/stores/motion'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { hasSameValues } from '@/utils/object'
import type { Arrangement, Move, Placement, StageObject } from './arrangement'

type Pose = Omit<Placement, 'depth'>

type Held = {
  placement: Pose
  animation: gsap.core.Animation
  to?: string
  is_loose: boolean
}

type Carried = { el: HTMLElement; from: Pose; tilt_per_px: number }

export type Director = ReturnType<typeof useDirector>

const POSE_KEYS = ['x', 'y', 'tilt', 'scale'] as const

export const DEFAULT_MOVE: Move = { duration: DURATIONS[300].s, ease: 'out' }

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

function travel(el: HTMLElement, placement: Pose, { duration, ease, delay, onStart }: Move) {
  const pose = poseOf(placement)

  return gsap.to(el, { ...pose, duration, ease, delay, onStart })
}

function moveOf({ journey, drag }: StageObject, { to, is_loose }: Held): Move | null {
  if (journey && journey.to !== to) return journey
  if (is_loose) return drag?.back ?? DEFAULT_MOVE

  return journey ? null : DEFAULT_MOVE
}

export function useDirector() {
  const motion = useMotionStore()
  const els = new Map<string, HTMLElement>()
  const held = new WeakMap<HTMLElement, Held>()

  let carried: Carried | null = null

  function keepEl(id: string, el: unknown) {
    if (el instanceof HTMLElement) els.set(id, el)
    else remove(id)
  }

  function remove(id: string) {
    const el = els.get(id)
    if (el) held.get(el)?.animation.kill()

    els.delete(id)
  }

  function perform(el: HTMLElement, placement: Placement, move: Move | null) {
    if (move && !motion.prefers_reduced_motion) return travel(el, placement, move)

    move?.onStart?.()

    return place(el, placement)
  }

  function send(el: HTMLElement, object: StageObject) {
    const { placement, journey } = object
    const previous = held.get(el)
    const arrival = { to: journey?.to, is_loose: false }

    if (previous && hasSameValues(previous.placement, placement, POSE_KEYS)) {
      held.set(el, { ...previous, ...arrival })
      return
    }

    previous?.animation.kill()

    const move = previous ? moveOf(object, previous) : null
    const animation = perform(el, placement, move)

    held.set(el, { placement: { ...placement }, animation, ...arrival })
  }

  function direct(arrangement: Arrangement) {
    for (const object of arrangement) {
      const el = els.get(object.id)
      if (el && el !== carried?.el) send(el, object)
    }
  }

  function pickUp({ id, drag }: StageObject) {
    const el = els.get(id)

    if (!el) return

    held.get(el)?.animation.kill()
    carried = { el, from: poseNow(el), tilt_per_px: drag?.tilt ?? 0 }
    carry(0, 0)
  }

  function carry(dx: number, dy: number) {
    if (!carried) return

    const { el, from, tilt_per_px } = carried
    const tilt = from.tilt + dx * tilt_per_px
    const placement = { ...from, x: from.x + dx, y: from.y + dy, tilt }
    const animation = place(el, placement)

    held.set(el, { placement, animation, to: held.get(el)?.to, is_loose: true })
  }

  function letGo(arrangement: Arrangement) {
    if (!carried) return

    carried = null
    direct(arrangement)
  }

  return { keepEl, direct, pickUp, carry, letGo }
}
