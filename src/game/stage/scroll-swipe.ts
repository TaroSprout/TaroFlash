import type { Scrolling } from './grip'
import { recentSpeed } from './recent-speed'
import { scrollMomentum } from './scroll-momentum'

type Asked = { does: 'pull' | 'let-go' | 'nothing' } | { does: 'step'; by: number }

const TURNS_BY = 5
const WHEEL_NOTCH = 80
const FLING = { from: 3000, per_stop: 1500 }

export function scrollSwipe() {
  const recent = recentSpeed()
  const momentum = scrollMomentum()

  let way = 0
  let scrolled = 0
  let steps = 0

  function restart() {
    recent.restart()
    momentum.restart()
    way = 0
    scrolled = 0
    steps = 0
  }

  function read(distance: number, notch: Scrolling['notch']): Asked {
    const is_notch = way === 0 && Math.abs(distance) >= WHEEL_NOTCH

    return is_notch && notch === 'steps' ? stepOnce(distance) : readSwipe(distance)
  }

  function stepOnce(distance: number): Asked {
    note(distance)

    return stepTo(1)
  }

  function readSwipe(distance: number): Asked {
    if (isNewSwipe(distance)) restart()

    const was_let_go = momentum.hasLetGo()

    note(distance)

    if (was_let_go) return { does: 'nothing' }
    if (steps > 0) return momentum.hasLetGo() ? { does: 'nothing' } : fling()

    return { does: momentum.hasLetGo() ? 'let-go' : 'pull' }
  }

  function note(distance: number) {
    const size = Math.abs(distance)

    way = way || Math.sign(distance)
    scrolled += distance
    recent.note(scrolled)
    momentum.note(size)
  }

  function fling(): Asked {
    const speed = recent.read()
    const over = Math.max(Math.abs(speed) - FLING.from, 0)
    const extra = Math.floor(over / FLING.per_stop)

    return stepTo(1 + extra)
  }

  function stepTo(reached: number): Asked {
    const by = reached - steps

    if (by <= 0) return { does: 'nothing' }

    steps = reached

    return { does: 'step', by: by * way }
  }

  function gaveWay() {
    steps = 1
  }

  function isNewSwipe(distance: number): boolean {
    const size = Math.abs(distance)
    const is_turning = way !== 0 && Math.sign(distance) !== way
    const is_pulling = steps === 0 && !momentum.hasLetGo()

    if (is_turning) return is_pulling || size > TURNS_BY

    return momentum.isPickedUpBy(size)
  }

  return { restart, read, gaveWay, hasLetGo: momentum.hasLetGo }
}
