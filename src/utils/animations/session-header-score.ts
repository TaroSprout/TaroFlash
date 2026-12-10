import { gsap } from 'gsap'
import { driftFloater } from './balance-spend'
import { bumpCount } from './count-bump'
import type { Play } from '@/utils/motion/transition'

export type ScoreValues = { points: number; fortune: number }

export type BankTargets = { points: HTMLElement; fortune: HTMLElement }

export type BankHooks = {
  onPoints: (points: number) => void
  onFortune: (fortune: number) => void
}

export type SweepSlot = {
  card: HTMLElement
  floater: HTMLElement
  fires: boolean
}

export const SWEEP_STEP = 0.18

const COUNT_STEP = 0.06
const COUNT_MAX = 0.9
const TENTHS = 10
const POP_DURATION = 0.288
const POP_PEAK = 0.4
const POP_SCALE = 1.35

function noPeak() {}

export function sweepLoadout(slots: readonly SweepSlot[]): gsap.core.Timeline {
  const timeline = gsap.timeline()

  slots.forEach(({ card, floater, fires }, slot) => {
    const at = slot * SWEEP_STEP

    timeline.to({}, { duration: SWEEP_STEP }, at)

    if (!fires) return

    const bump = bumpCount(card, noPeak)
    const drift = driftFloater(floater)

    timeline.add(bump, at)
    timeline.add(drift, at)
  })

  return timeline
}

export function countScore(
  from: number,
  to: number,
  onTick: (value: number) => void
): gsap.core.Tween {
  const counter = { value: from }
  const steps = Math.max(0, Math.floor(to) - Math.floor(from))
  const duration = Math.min(COUNT_MAX, steps * COUNT_STEP)
  let next = Math.floor(from) + 1

  function cross() {
    while (next <= counter.value) {
      onTick(next)
      next++
    }
  }

  return gsap.to(counter, { value: to, duration, ease: 'out', onUpdate: cross })
}

export function popFortune(
  el: HTMLElement,
  count: number,
  onPop: (pop: number) => void
): gsap.core.Timeline {
  const timeline = gsap.timeline()

  for (let pop = 0; pop < count; pop++) {
    const bump = bumpCount(el, () => onPop(pop))

    timeline.add(bump)
  }

  return timeline
}

export function bankScore(
  { from, to }: { from: ScoreValues; to: ScoreValues },
  targets: BankTargets,
  hooks: BankHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const delta = toTenths(to.fortune - from.fortune)
  const pops = Math.round(Math.abs(delta) * TENTHS)
  const step = Math.sign(delta) / TENTHS

  function popped(index: number) {
    const last = index === pops - 1
    const fortune = last ? to.fortune : toTenths(from.fortune + step * (index + 1))

    hooks.onFortune(fortune)
  }

  const count = countScore(from.points, to.points, hooks.onPoints)
  const raise = popFortune(targets.fortune, pops, popped)

  timeline.add(count)
  timeline.add(raise)

  return timeline
}

function toTenths(value: number): number {
  return Math.round(value * TENTHS) / TENTHS
}

export const popCount: Play = (el) => {
  const timeline = gsap.timeline()
  const rise = { scale: POP_SCALE, duration: POP_DURATION * POP_PEAK, ease: 'out' }
  const fall = { scale: 1, duration: POP_DURATION * (1 - POP_PEAK), ease: 'in-out' }

  timeline.fromTo(el, { scale: 1 }, rise)
  timeline.to(el, fall)
  timeline.set(el, { clearProps: 'transform,opacity' })

  return timeline
}
