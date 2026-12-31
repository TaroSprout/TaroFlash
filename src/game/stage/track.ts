import { gsap } from 'gsap'
import { coast, stopAfter } from './coast'
import { DEFAULT_MOVE } from './pose'
import { useSelectedStop, type Stops } from './selected-stop'
import { useSettling } from './settling'
import { trackGrip } from './track-grip'
import { trackPosition } from './track-position'

type TrackOptions = { stops: Stops; onChoose?: () => void; swipeAfter?: () => number }

export type Track = ReturnType<typeof useTrack> & {
  lag?: () => number
  step?: (by: number) => void
}

export function useTrack({ stops, onChoose, swipeAfter }: TrackOptions) {
  const settling = useSettling()
  const selection = useSelectedStop(stops)
  const position = trackPosition(selection)
  const grip = trackGrip(position, selection)
  const { selected_stop, select, stopOf, lastStop } = selection

  function hold(): number {
    settling.stop()

    return grip.grab()
  }

  function letGo() {
    const release = grip.release()
    const stop = stopAfter(release, swipeAfter?.())

    choose(stop)

    const tween = coast(position, release.speed)

    settling.play(tween)
  }

  function settleOn(stop: number) {
    if (stop === selected_stop.value && position.isAtRest()) return sitOn(stop)

    choose(stop)

    const tween = gsap.to(position, {
      from_selected: 0,
      ...DEFAULT_MOVE,
      onUpdate: position.report
    })

    settling.play(tween)
  }

  function startOn(id: string) {
    const stop = stopOf(id)

    if (stop < 0 || stop === selected_stop.value) return

    select(stop)
    sitOn(stop)
  }

  function goBack() {
    settleOn(selected_stop.value)
  }

  function choose(stop: number) {
    if (stop === selected_stop.value) return

    position.choose(stop)
    onChoose?.()
  }

  function sitOn(stop: number) {
    settling.stop()
    position.moveTo(stop)
  }

  const { at, follow, takeInStops } = position

  return {
    selected_stop,
    at,
    follow,
    lastStop,
    hold,
    pullTo: grip.pullTo,
    letGo,
    settleOn,
    startOn,
    goBack,
    takeInStops
  }
}
