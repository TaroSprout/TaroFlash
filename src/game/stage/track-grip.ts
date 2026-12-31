import type { Release } from './coast'
import { recentSpeed } from './recent-speed'
import type { SelectedStop } from './selected-stop'
import type { TrackPosition } from './track-position'

export function trackGrip(position: TrackPosition, { lastStop }: SelectedStop) {
  const speed = recentSpeed()

  let started_on = 0

  function grab(): number {
    const raw = position.raw()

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
    return { raw: position.raw(), speed: speed.read(), started_on, last_stop: lastStop() }
  }

  return { grab, pullTo, release }
}
