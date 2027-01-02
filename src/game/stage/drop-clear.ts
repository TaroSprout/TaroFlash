import { clamp } from '@/utils/clamp'
import type { Box } from '../overlap'
import type { Ride, RowPosition } from './arrangement'
import type { SlidObstacle } from './obstacle'
import type { Pose } from './pose'

export type Rider = { ride: Ride }

type Passing = {
  rider: Rider
  riders: Iterable<Rider>
  at: RowPosition
  obstacle: SlidObstacle
}

const BESIDE_WITHIN = 0.001

export function dropClear({ rider, riders, at, obstacle }: Passing): number {
  if (obstacle.slid === 0) return 0

  const { row, stop } = rider.ride
  const on_row = [...riders].filter(({ ride }) => ride.row === row)
  const last_stop = row.x.lastStop()
  const furthest = Math.max(last_stop, 0)
  const x = clamp(at.x, 0, furthest)
  const before = Math.floor(x)
  const after = Math.ceil(x)

  function dropWhenSelected(selected: number): number {
    const level = on_row.filter(({ ride }) => ride.stop !== selected)
    const moving_together = stop === selected ? [rider] : level
    const needs = moving_together.map((one) => needOf(one, { x: selected, y: at.y }, obstacle))

    return Math.max(0, ...needs)
  }

  const drop_before = dropWhenSelected(before)
  const drop_after = dropWhenSelected(after)

  return drop_before + (drop_after - drop_before) * (x - before)
}

function needOf({ ride }: Rider, at: RowPosition, obstacle: SlidObstacle): number {
  const { row, stop } = ride
  const look = row.lookAt(stop, at)
  const parts = row.reachAt(stop, at)
  const needs = parts.map((part) => needOfPart(part, look, obstacle))

  return Math.max(0, ...needs)
}

function needOfPart(part: Box, look: Pose, obstacle: SlidObstacle): number {
  const right = look.x + part.right * look.scale
  const top = look.y + part.top * look.scale

  if (right <= obstacle.left + BESIDE_WITHIN) return 0

  const need_at_rest = Math.max(0, obstacle.bottom - top)
  const need_slid = Math.max(0, obstacle.bottom + obstacle.slid - top)

  return need_slid - need_at_rest
}
