import type { Release } from './coast'
import { recentSpeed } from './recent-speed'
import type { SelectedStop } from './selected-stop'
import type { TrackPosition } from './track-position'

export function trackGrip(position: TrackPosition, { selected_stop, lastStop }: SelectedStop) {
  const speed = recentSpeed()

  let held_from = 0
  let started_on = 0

  function grab(): number {
    const raw = position.raw()

    held_from = raw
    started_on = position.from_selected < 0 ? Math.ceil(raw) : Math.floor(raw)
    speed.restart()
    speed.note(raw)

    return raw
  }

  function pullTo(raw: number) {
    speed.note(raw)
    position.moveTo(raw)
  }

  function release(): Release {
    return {
      raw: position.raw(),
      speed: speed.read(),
      held_from,
      started_on,
      selected_stop: selected_stop.value,
      last_stop: lastStop()
    }
  }

  return { grab, pullTo, release }
}
