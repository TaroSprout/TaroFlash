import { gsap } from 'gsap'
import type { Ride } from './arrangement'
import { DEFAULT_MOVE, mixPoses, place, type Pose } from './pose'

export function followTrack(el: HTMLElement, { row, stop }: Ride, from?: Pose): () => void {
  const { track, lookAt } = row
  const blend = { share: from ? 0 : 1 }
  const unfollow = track.follow(draw)
  const blending = from && gsap.to(blend, { share: 1, ...DEFAULT_MOVE, onUpdate: draw })

  draw()

  function draw() {
    const at = track.at()
    const look = lookAt(stop, at)
    const pose = from && blend.share < 1 ? mixPoses(from, look, blend.share) : look

    place(el, pose)
  }

  return () => {
    blending?.kill()
    unfollow()
  }
}
