import { clamp } from '@/utils/clamp'
import type { Ride, RowPosition } from './arrangement'
import type { SlidObstacle } from './obstacle'

export type Rider = { ride: Ride; width: number; height: number }

type Passing = {
  rider: Rider
  riders: Iterable<Rider>
  at: RowPosition
  obstacle: SlidObstacle
}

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

function needOf({ ride, width, height }: Rider, at: RowPosition, obstacle: SlidObstacle): number {
  const look = ride.row.lookAt(ride.stop, at)
  const right = look.x + (width * look.scale) / 2
  const top = look.y - (height * look.scale) / 2

  if (right <= obstacle.left) return 0

  const need_at_rest = Math.max(0, obstacle.bottom - top)
  const need_slid = Math.max(0, obstacle.bottom + obstacle.slid - top)

  return need_slid - need_at_rest
}
