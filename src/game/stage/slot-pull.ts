import { isBreakingFree, RESISTANCE } from './coast'
import type { Feel } from './feel'
import { recentSpeed } from './recent-speed'

export type SlotPull = ReturnType<typeof slotPull>

export function slotPull(feel: () => Feel) {
  const recent = recentSpeed()

  let held_from = 0
  let pulled = 0
  let has_given = false

  function grab(raw: number) {
    release()
    recent.restart()
    recent.note(raw)
    held_from = raw
    has_given = false
  }

  function pullTo(raw: number): number {
    recent.note(raw)
    pulled = raw - held_from

    const { hold } = feel()

    return Math.abs(pulled) >= hold ? Math.sign(pulled) : 0
  }

  function giveWay() {
    held_from += pulled
    pulled = 0
    has_given = true
  }

  function offset(): number {
    const { hold, give } = feel()
    const strain = Math.min(Math.abs(pulled) / hold, 1)

    return Math.sign(pulled) * give * (1 - (1 - strain) ** 2)
  }

  function stopsCarried(speed: number): number {
    const carried = pulled + speed / RESISTANCE

    if (isBreakingFree(speed)) return Math.round(carried)

    const is_pulled_free = !has_given && carried * Math.sign(pulled) >= feel().hold

    return is_pulled_free ? Math.sign(pulled) : 0
  }

  function release() {
    pulled = 0
  }

  return { grab, pullTo, giveWay, offset, speed: recent.read, stopsCarried, release }
}
