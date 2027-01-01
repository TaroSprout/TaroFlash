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
  starts_on?: string
  keepsGone?: () => boolean
  feel: () => Feel
  onChoose?: () => void
  onPass?: () => void
}

export function useSlottedTrack(options: SlottedTrackOptions) {
  const { stops, starts_on, keepsGone, feel, onChoose, onPass } = options
  const motion = useMotionStore()
  const selection = useSelectedStop({ stops, starts_on, keepsGone })
  const position = trackPosition(selection)
  const passing = passingStops({ position, stops, onPass })
  const pull = slotPull(feel, isLast)
  const slide = useSlotSlide({
    position,
    selection,
    pull,
    snap: () => feel().snap,
    onChoose,
    onMove: passing.check
  })
  const grip = slotGrip({ position, selection, pull, slide })
  const { selected_stop, selected_id, stopOf, lastStop } = selection

  function isLast(way: number): boolean {
    const next = selected_stop.value + way

    return next < 0 || next > lastStop()
  }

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
    position.takeInStops()
    passing.takeInStops()
  }

  function lag(): number {
    return motion.prefers_reduced_motion ? 0 : feel().lag
  }

  const { at, follow } = position
  const { hold, pullTo, letGo, step } = grip

  return {
    selected_stop,
    selected_id,
    at,
    follow,
    lag,
    lastStop,
    hold,
    pullTo,
    letGo,
    settleOn,
    step,
    startOn,
    goBack,
    takeInStops
  }
}
