import type { Ride, RowPosition } from './arrangement'
import { dropClear, type Rider } from './drop-clear'
import type { ObstacleSlide } from './obstacle'

export type Riders = ReturnType<typeof ridersPast>

export function ridersPast(obstacle: ObstacleSlide) {
  const riders = new Set<Rider>()

  function join(el: HTMLElement, ride: Ride, onSlide: () => void) {
    const rider = { ride, width: el.offsetWidth, height: el.offsetHeight }
    const unfollow = obstacle.follow(onSlide)

    riders.add(rider)

    function dropAt(at: RowPosition): number {
      const slid_obstacle = obstacle.now()

      return dropClear({ rider, riders, at, obstacle: slid_obstacle })
    }

    function leave() {
      unfollow()
      riders.delete(rider)
    }

    return { dropAt, leave }
  }

  return { join }
}
