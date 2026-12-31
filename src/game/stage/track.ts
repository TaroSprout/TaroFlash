import { gsap } from 'gsap'
import { coast, stopAfter } from './coast'
import { DEFAULT_MOVE } from './pose'
import { recentSpeed } from './recent-speed'
import { useSelectedStop, type Stops } from './selected-stop'
import { useSettling } from './settling'
import { trackPosition } from './track-position'

type TrackOptions = { stops: Stops; starts_on?: string; onChoose?: () => void }

export type Track = ReturnType<typeof useTrack>

const AT_REST_WITHIN = 1e-6

export function useTrack({ stops, starts_on, onChoose }: TrackOptions) {
  const settling = useSettling()
  const speed = recentSpeed()
  const selection = useSelectedStop(stops, starts_on)
  const position = trackPosition(selection)
  const { selected_stop, lastStop } = selection

  let started_on = selected_stop.value

  function hold(): number {
    const raw = position.raw()

    settling.stop()
    started_on = position.from_selected < 0 ? Math.ceil(raw) : Math.floor(raw)
    speed.restart()
    speed.note(raw)

    return raw
  }

  function pullTo(raw: number) {
    speed.note(raw)
    position.moveTo(raw)
  }

  function letGo() {
    const release = {
      raw: position.raw(),
      speed: speed.read(),
      started_on,
      last_stop: lastStop()
    }
    const stop = stopAfter(release)

    choose(stop)

    const tween = coast(position, release.speed)

    settling.play(tween)
  }

  function settleOn(stop: number) {
    if (isRestingOn(stop)) return sitOn(stop)

    choose(stop)

    const tween = gsap.to(position, {
      from_selected: 0,
      ...DEFAULT_MOVE,
      onUpdate: position.report
    })

    settling.play(tween)
  }

  function goBack() {
    settleOn(selected_stop.value)
  }

  function choose(stop: number) {
    if (stop === selected_stop.value) return

    position.choose(stop)
    onChoose?.()
  }

  function isRestingOn(stop: number): boolean {
    return stop === selected_stop.value && Math.abs(position.from_selected) < AT_REST_WITHIN
  }

  function sitOn(stop: number) {
    settling.stop()
    position.moveTo(stop)
  }

  const { at, follow, takeInStops } = position

  return { selected_stop, at, follow, lastStop, hold, pullTo, letGo, settleOn, goBack, takeInStops }
}
