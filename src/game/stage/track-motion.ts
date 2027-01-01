import { clamp } from '@/utils/clamp'
import type { Landing } from './grip'
import type { PassingStops } from './passing-stops'
import type { SelectedStop } from './selected-stop'
import { useSettling } from './settling'
import type { TrackPosition } from './track-position'

type TrackMotionOptions = {
  position: TrackPosition
  selection: SelectedStop
  passing: PassingStops
  onChoose?: () => void
}

export type TrackMotion = ReturnType<typeof useTrackMotion>

const ARRIVED_WITHIN = 0.1

export function useTrackMotion(options: TrackMotionOptions) {
  const { position, selection, passing, onChoose } = options
  const settling = useSettling()

  let onArrive: (() => void) | undefined

  function land(landing: Landing, onLanded?: () => void) {
    const last_stop = selection.lastStop()
    const last = Math.max(last_stop, 0)
    const stop = clamp(landing.stop, 0, last)
    const is_new = stop !== selection.selected_stop.value

    rest()
    onArrive = onLanded
    if (is_new) position.choose(stop)

    const tween = landing.settle()

    moved()

    if (tween) settling.play(tween)
    if (is_new) onChoose?.()
  }

  function moved() {
    position.report()
    passing.check()
    arrive()
  }

  function rest() {
    settling.stop()
    onArrive = undefined
  }

  function arrive() {
    if (Math.abs(position.from_selected) > ARRIVED_WITHIN) return

    const arrived = onArrive
    onArrive = undefined
    arrived?.()
  }

  return { land, moved, rest }
}
