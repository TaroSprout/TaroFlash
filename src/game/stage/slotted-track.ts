import { useMotionStore } from '@/stores/motion'
import type { Feel } from './feel'
import { passingStops } from './passing-stops'
import { useSelectedStop, type Stops } from './selected-stop'
import { slotGrip } from './slot-grip'
import { slotPull } from './slot-pull'
import { useSlotSlide } from './slot-slide'
import { trackPosition } from './track-position'

type SlottedTrackOptions = {
  stops: Stops
  feel: () => Feel
  onChoose?: () => void
  onPass?: () => void
}

export function useSlottedTrack({ stops, feel, onChoose, onPass }: SlottedTrackOptions) {
  const motion = useMotionStore()
  const selection = useSelectedStop(stops)
  const position = trackPosition(selection)
  const passing = passingStops(position, onPass)
  const pull = slotPull(feel)
  const slide = useSlotSlide({
    position,
    selection,
    pull,
    snap: () => feel().snap,
    onChoose,
    onMove: passing.check
  })
  const grip = slotGrip({ position, selection, pull, slide })
  const { selected_stop, stopOf, lastStop } = selection

  let laid = stops()

  function settleOn(stop: number, onArrive?: () => void) {
    pull.release()
    slide.slideInto(stop, { onArrive })
  }

  function startOn(id: string) {
    const stop = stopOf(id)

    if (stop < 0 || stop === selected_stop.value) return

    pull.release()
    slide.sitOn(stop)
    passing.restart()
  }

  function goBack() {
    settleOn(selected_stop.value)
  }

  function takeInStops() {
    const before = laid
    laid = stops()

    position.takeInStops()

    if (!isSameRow(before, laid)) passing.restart()
  }

  function lag(): number {
    return motion.prefers_reduced_motion ? 0 : feel().lag
  }

  const { at, follow } = position
  const { hold, pullTo, letGo } = grip

  return {
    selected_stop,
    at,
    follow,
    lag,
    lastStop,
    hold,
    pullTo,
    letGo,
    settleOn,
    startOn,
    goBack,
    takeInStops
  }
}

function isSameRow(before: readonly string[], now: readonly string[]): boolean {
  return before.length === now.length && before.every((id, stop) => id === now[stop])
}
