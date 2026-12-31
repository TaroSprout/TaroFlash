import { gsap } from 'gsap'
import type { Ride } from './arrangement'
import { DEFAULT_MOVE, mixPoses, place, type Pose } from './pose'

type Blend = { from: Pose; share: number }

export type Rider = ReturnType<typeof seatRider>

export function seatRider(el: HTMLElement, first: Ride) {
  let ride = first
  let drawn = lookNow()
  let blend: Blend | null = null
  let unfollow = ride.track.follow(draw)

  draw()

  function lookNow(): Pose {
    const at = ride.track.at()

    return ride.lookAt(at)
  }

  function draw() {
    const live = lookNow()

    drawn = blend ? mixPoses(blend.from, live, blend.share) : live
    place(el, drawn)
  }

  function changeTo(next: Ride) {
    unfollow()
    ride = next
    unfollow = ride.track.follow(draw)
  }

  function blendTo(next: Ride) {
    endBlend()
    changeTo(next)

    blend = { from: drawn, share: 0 }
    gsap.to(blend, { share: 1, ...DEFAULT_MOVE, onUpdate: draw, onComplete: endBlend })
  }

  function jumpTo(next: Ride) {
    endBlend()
    changeTo(next)
    draw()
  }

  function endBlend() {
    if (blend) gsap.killTweensOf(blend)

    blend = null
  }

  function leave() {
    endBlend()
    unfollow()
  }

  function isOn({ lookAt }: Ride): boolean {
    return lookAt === ride.lookAt
  }

  return { isOn, blendTo, jumpTo, leave }
}
