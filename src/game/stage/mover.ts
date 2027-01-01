import type { gsap } from 'gsap'
import type { useMotionStore } from '@/stores/motion'
import { hasSameValues } from '@/utils/object'
import type { Move, Placement, RestingObject, Ride, StageObject } from './arrangement'
import { followTrack } from './follow-track'
import { DEFAULT_MOVE, place, POSE_KEYS, poseNow, travel, type Pose } from './pose'
import type { Riders } from './riders'

type Resting = {
  state: 'resting'
  placement: Pose
  to?: string
  animation?: gsap.core.Animation
}

type Following = { state: 'following'; ride: Ride; unfollow: () => void }

type Carried = {
  state: 'carried'
  from: Pose
  placement: Pose
  tilt_per_px: number
  to?: string
}

type Motion = Resting | Following | Carried

type MotionStore = Pick<ReturnType<typeof useMotionStore>, 'prefers_reduced_motion'>

export type Mover = ReturnType<typeof moverOf>

const RIDE_KEYS = ['row', 'stop'] as const

export function moverOf(el: HTMLElement, store: MotionStore, riders: Riders) {
  let motion: Motion | null = null

  function send(object: StageObject) {
    motion = object.ride ? follow(object.ride) : rest(object)
  }

  function follow(ride: Ride): Following {
    if (motion?.state === 'following' && hasSameValues(motion.ride, ride, RIDE_KEYS)) return motion

    stop()

    const from = motion && !store.prefers_reduced_motion ? poseNow(el) : undefined
    const unfollow = followTrack(el, { ride, riders, from })

    return { state: 'following', ride, unfollow }
  }

  function rest(object: RestingObject): Resting {
    const { placement, journey } = object
    const arrival = { state: 'resting', placement: { ...placement }, to: journey?.to } as const

    if (motion && isHeadedFor(motion, placement)) {
      return { ...arrival, animation: animationOf(motion) }
    }

    stop()

    const move = motion && moveOf(object, motion)
    const animation = perform(placement, move)

    return { ...arrival, animation }
  }

  function perform(placement: Placement, move: Move | null) {
    if (move && !store.prefers_reduced_motion) return travel(el, placement, move)

    move?.onStart?.()

    return place(el, placement)
  }

  function pickUp({ drag }: RestingObject) {
    stop()

    const from = poseNow(el)
    const to = destinationOf(motion)

    motion = { state: 'carried', from, placement: from, tilt_per_px: drag?.tilt ?? 0, to }
  }

  function carry(dx: number, dy: number) {
    if (motion?.state !== 'carried') return

    const { from, tilt_per_px } = motion
    const tilt = from.tilt + dx * tilt_per_px
    const placement = { ...from, x: from.x + dx, y: from.y + dy, tilt }

    motion.placement = placement
    place(el, placement)
  }

  function stop() {
    if (motion?.state === 'following') motion.unfollow()
    if (motion?.state === 'resting') motion.animation?.kill()
  }

  function isCarried(): boolean {
    return motion?.state === 'carried'
  }

  return { el, send, pickUp, carry, stop, isCarried }
}

function isHeadedFor(motion: Motion, placement: Placement): boolean {
  return motion.state !== 'following' && hasSameValues(motion.placement, placement, POSE_KEYS)
}

function animationOf(motion: Motion) {
  return motion.state === 'resting' ? motion.animation : undefined
}

function destinationOf(motion: Motion | null): string | undefined {
  return motion?.state === 'following' ? undefined : motion?.to
}

function moveOf({ journey, drag }: RestingObject, motion: Motion): Move | null {
  if (journey && journey.to !== destinationOf(motion)) return journey
  if (motion.state === 'carried') return drag?.back ?? DEFAULT_MOVE

  return journey ? null : DEFAULT_MOVE
}
