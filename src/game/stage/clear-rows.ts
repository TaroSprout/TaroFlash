import type { Arrangement, Row, StageObject } from './arrangement'
import type { ObstacleSlide } from './obstacle'
import { middleOf, shrinkClear } from './shrink-clear'

export function clearRows(obstacle: ObstacleSlide) {
  const cleared = new WeakMap<Row, Row>()

  function clear(row: Row): Row {
    const known = cleared.get(row)

    if (known) return known

    const clear_row = { ...row, lookAt: clearLook(row, obstacle) }
    cleared.set(row, clear_row)

    return clear_row
  }

  function clearObject(object: StageObject): StageObject {
    if (!object.ride) return object

    const row = clear(object.ride.row)

    return { ...object, ride: { ...object.ride, row } }
  }

  function clearAll(arrangement: Arrangement): Arrangement {
    return arrangement.map(clearObject)
  }

  return { clear, clearAll }
}

function clearLook(row: Row, obstacle: ObstacleSlide): Row['lookAt'] {
  const shrinkOf = shrinkClear(row, obstacle.now)

  return (stop, at) => {
    const look = row.lookAt(stop, at)
    const shrink = shrinkOf(stop, at)

    if (shrink === 1) return look

    const middle = middleOf(row, stop, at)

    return { ...look, x: middle + (look.x - middle) * shrink, scale: look.scale * shrink }
  }
}
