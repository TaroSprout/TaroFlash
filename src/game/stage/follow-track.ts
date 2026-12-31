import { gsap } from 'gsap'
import type { Ride } from './arrangement'
import { DEFAULT_MOVE, mixPoses, place, type Pose } from './pose'
import { positionOf, tracksOf } from './row-geometry'

export function followTrack(el: HTMLElement, { row, stop }: Ride, from?: Pose): () => void {
  const blend = { share: from ? 0 : 1 }
  const unfollows = tracksOf(row).map((track) => track.follow(draw))
  const blending = from && gsap.to(blend, { share: 1, ...DEFAULT_MOVE, onUpdate: draw })

  draw()

  function draw() {
    const at = positionOf(row)
    const look = row.lookAt(stop, at)
    const pose = from && blend.share < 1 ? mixPoses(from, look, blend.share) : look

    place(el, pose)
  }

  return () => {
    blending?.kill()

    for (const unfollow of unfollows) unfollow()
  }
}
