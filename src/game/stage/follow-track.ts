import { gsap } from 'gsap'
import type { Ride } from './arrangement'
import { DEFAULT_MOVE, mixPoses, place, type Pose } from './pose'
import type { Riders } from './riders'
import { trailBehind } from './trail'

type Following = { ride: Ride; riders: Riders; from?: Pose }

export function followTrack(el: HTMLElement, { ride, riders, from }: Following): () => void {
  const { row, stop } = ride
  const blend = { share: from ? 0 : 1 }
  const across = trailBehind({ track: row.x, stop, onMove: draw })
  const rider = riders.join(el, ride, draw)
  const unfollow = row.y?.track.follow(draw)
  const blending = from && gsap.to(blend, { share: 1, ...DEFAULT_MOVE, onUpdate: draw })

  draw()

  function draw() {
    const at = { x: across.at(), y: row.y?.track.at() ?? 0 }
    const look = row.lookAt(stop, at)
    const drop = rider.dropAt(at)
    const clear = { ...look, y: look.y + drop }
    const pose = from && blend.share < 1 ? mixPoses(from, clear, blend.share) : clear

    place(el, pose)
  }

  return () => {
    blending?.kill()
    across.stop()
    rider.leave()
    unfollow?.()
  }
}
