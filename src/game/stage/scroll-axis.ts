import type { Axis } from './arrangement'

type Scroll = Pick<WheelEvent, 'deltaX' | 'deltaY'>

const TURNS_AT = { least: 8, times: 2 }

export function scrollAxis(hasLetGo: (axis: Axis) => boolean) {
  let axis: Axis | null = null

  function read({ deltaX, deltaY }: Scroll): Axis {
    const across = Math.abs(deltaX)
    const up_or_down = Math.abs(deltaY)

    axis ??= across > up_or_down ? 'x' : 'y'

    const along = axis === 'x' ? across : up_or_down
    const beside = axis === 'x' ? up_or_down : across

    if (hasLetGo(axis) && isTurning(along, beside)) axis = axis === 'x' ? 'y' : 'x'

    return axis
  }

  function restart() {
    axis = null
  }

  return { read, restart }
}

function isTurning(along: number, beside: number): boolean {
  return beside >= TURNS_AT.least && beside >= along * TURNS_AT.times
}
