import type { Grip, Landing } from './grip'
import type { SelectedStop } from './selected-stop'
import type { TrackMotion } from './track-motion'
import type { TrackPosition } from './track-position'

type TrackMovesOptions = {
  grip: Grip
  position: TrackPosition
  selection: SelectedStop
  motion: TrackMotion
}

export function trackMoves({ grip, position, selection, motion }: TrackMovesOptions) {
  const { land, moved, rest } = motion
  const { selected_stop } = selection
  const gripped = grip.take({ position, selection, onMove: moved })

  function hold(): number {
    const raw = position.raw()
    const landing = gripped.grab()

    landOrRest(landing)

    return raw
  }

  function landOrRest(landing: Landing | null) {
    if (landing) land(landing)
    else rest()
  }

  function pullTo(raw: number): boolean {
    const landing = gripped.pullTo(raw)

    if (landing) land(landing)

    return landing !== null
  }

  function letGo() {
    const landing = gripped.letGo()

    land(landing)
  }

  function settleOn(stop: number, onArrive?: () => void) {
    const landing = gripped.settleOn(stop)

    land(landing, onArrive)
  }

  function step(by: number) {
    settleOn(selected_stop.value + by)
  }

  function goBack() {
    settleOn(selected_stop.value)
  }

  return { hold, pullTo, letGo, settleOn, step, goBack }
}
