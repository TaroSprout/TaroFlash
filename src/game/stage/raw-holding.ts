import { findCrossing } from '@/utils/find-crossing'
import type { Ride } from './arrangement'

type Grasp = { grip: number; x: number }

const REACH_IN_STOPS = 100

export function rawHolding({ stop, lookAt }: Ride, { grip, x }: Grasp): number {
  const range = { from: stop - REACH_IN_STOPS, to: stop + REACH_IN_STOPS }

  function pointerPastGrip(raw: number): number {
    const look = lookAt(raw)

    return x - (look.x + grip * look.scale)
  }

  return findCrossing(pointerPastGrip, range)
}
