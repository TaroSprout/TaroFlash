import { gsap } from 'gsap'
import type { Ride } from './arrangement'
import { DEFAULT_MOVE, mixPoses, place, type Pose } from './pose'
import { trailBehind } from './trail'

export function followTrack(el: HTMLElement, { row, stop }: Ride, from?: Pose): () => void {
  const blend = { share: from ? 0 : 1 }
  const across = trailBehind({ track: row.x, stop, onMove: draw })
  const unfollow = row.y?.track.follow(draw)
  const blending = from && gsap.to(blend, { share: 1, ...DEFAULT_MOVE, onUpdate: draw })

  draw()

  function draw() {
    const at = { x: across.at(), y: row.y?.track.at() ?? 0 }
    const look = row.lookAt(stop, at)
    const pose = from && blend.share < 1 ? mixPoses(from, look, blend.share) : look

    place(el, pose)
  }

  return () => {
    blending?.kill()
    across.stop()
    unfollow?.()
  }
}
