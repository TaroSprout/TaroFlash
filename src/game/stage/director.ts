import { useMotionStore } from '@/stores/motion'
import type { Arrangement, RestingObject, StageObject } from './arrangement'
import { moverOf, type Mover } from './mover'
import type { ObstacleSlide } from './obstacle'
import { ridersPast } from './riders'
import { tracksOf } from './row-geometry'
import type { Track } from './track'

export type Director = ReturnType<typeof useDirector>

export function useDirector(obstacle: ObstacleSlide) {
  const motion = useMotionStore()
  const movers = new Map<string, Mover>()
  const riders = ridersPast(obstacle)

  let ridden: readonly Track[] = []

  function keepEl(id: string, el: unknown) {
    const previous = movers.get(id)

    if (previous?.el === el) return

    previous?.stop()

    movers.delete(id)

    if (!(el instanceof HTMLElement)) return

    const mover = moverOf(el, motion, riders)
    movers.set(id, mover)
  }

  function direct(arrangement: Arrangement) {
    for (const object of arrangement) {
      const mover = movers.get(object.id)
      if (!mover?.isCarried()) mover?.send(object)
    }

    const ridden_now = arrangement.flatMap(({ ride }) => (ride ? tracksOf(ride.row) : []))
    const tracks = new Set([...ridden, ...ridden_now])

    ridden = ridden_now

    for (const track of tracks) track.takeInStops()
  }

  function pickUp(object: RestingObject) {
    movers.get(object.id)?.pickUp(object)
  }

  function carry(id: string, dx: number, dy: number) {
    movers.get(id)?.carry(dx, dy)
  }

  function letGo(object: StageObject) {
    movers.get(object.id)?.send(object)
  }

  return { keepEl, direct, pickUp, carry, letGo }
}
