import type { Ref } from 'vue'
import { useMotionStore } from '@/stores/motion'
import type { Grip, Scrolling } from './grip'
import { passingStops } from './passing-stops'
import { useSelectedStop, type Stops } from './selected-stop'
import { useTrackMotion } from './track-motion'
import { trackMoves } from './track-moves'
import { trackPosition } from './track-position'

export type Track = {
  selected_stop: Readonly<Ref<number>>
  selected_id: Readonly<Ref<string | undefined>>
  scrolling: Scrolling
  at: () => number
  follow: (onChange: () => void) => () => void
  lag: () => number
  lastStop: () => number
  hold: () => number
  pullTo: (raw: number) => boolean
  letGo: () => void
  settleOn: (stop: number, onArrive?: () => void) => void
  step: (by: number) => void
  goBack: () => void
  takeInStops: () => void
}

type TrackOptions = {
  stops: Stops
  grip: Grip
  starts_on?: string
  keepsGone?: () => boolean
  onChoose?: () => void
  onPass?: () => void
}

export function useTrack(options: TrackOptions): Track {
  const { stops, grip, starts_on, keepsGone, onChoose, onPass } = options
  const preferences = useMotionStore()
  const selection = useSelectedStop({ stops, starts_on, keepsGone })
  const position = trackPosition(selection)
  const passing = passingStops({ position, stops, onPass })
  const motion = useTrackMotion({ position, selection, passing, onChoose })
  const moves = trackMoves({ grip, position, selection, motion })

  function takeInStops() {
    position.takeInStops()
    passing.takeInStops()
  }

  function lag(): number {
    return preferences.prefers_reduced_motion ? 0 : grip.lag
  }

  const { selected_stop, selected_id, lastStop } = selection
  const { at, follow } = position
  const { scrolling } = grip

  return { selected_stop, selected_id, scrolling, at, follow, lag, lastStop, takeInStops, ...moves }
}
