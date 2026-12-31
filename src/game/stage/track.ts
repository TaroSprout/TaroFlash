import { gsap } from 'gsap'
import { coast } from './coast'
import { DEFAULT_MOVE } from './pose'
import { recentSpeed } from './recent-speed'
import { useSettling } from './settling'
import { trackPosition } from './track-position'

type TrackOptions = {
  lastStop: () => number
  chosenStop: () => number
  onChoose: (stop: number) => void
}

export type Track = ReturnType<typeof useTrack>

const AT_REST_WITHIN = 1e-6

export function useTrack({ lastStop, chosenStop, onChoose }: TrackOptions) {
  const settling = useSettling()
  const speed = recentSpeed()

  let heading = chosenStop()
  let started_on = heading

  const position = trackPosition(heading, lastStop)

  function hold(): number {
    settling.stop()
    started_on = position.raw < heading ? Math.ceil(position.raw) : Math.floor(position.raw)
    speed.restart()
    speed.note(position.raw)

    return position.raw
  }

  function pullTo(raw: number) {
    speed.note(raw)
    position.moveTo(raw)
  }

  function letGo() {
    const release = { speed: speed.read(), started_on, last_stop: lastStop() }
    const { tween, stop } = coast(position, release)

    headFor(stop)
    settling.play(tween)
  }

  function settleOn(stop: number) {
    if (isRestingOn(stop)) return sitOn(stop)

    headFor(stop)
    const tween = gsap.to(position, { raw: stop, ...DEFAULT_MOVE, onUpdate: position.report })
    settling.play(tween)
  }

  function goBack() {
    const stop = chosenStop()

    settleOn(stop)
  }

  function refit() {
    const stop = chosenStop()

    if (stop !== heading) sitOn(stop)
  }

  function headFor(stop: number) {
    heading = stop

    if (stop !== chosenStop()) onChoose(stop)
  }

  function isRestingOn(stop: number): boolean {
    return stop === chosenStop() && Math.abs(position.raw - stop) < AT_REST_WITHIN
  }

  function sitOn(stop: number) {
    settling.stop()
    heading = stop
    position.moveTo(stop)
  }

  const { at, follow } = position

  return { at, follow, lastStop, hold, pullTo, letGo, settleOn, goBack, refit }
}
