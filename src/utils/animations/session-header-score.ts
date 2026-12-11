import { gsap } from 'gsap'
import { bumpCount } from './count-bump'
import type { Play } from '@/utils/motion/transition'

export type ScoreValues = { points: number; fortune: number }

export type BankTargets = { points: HTMLElement; fortune: HTMLElement }

export type BankHooks = {
  onPoints: (points: number) => void
  onFortune: (fortune: number) => void
}

const BEAT_GAP = 0.06
const MAX_BEATS = 10
const DECADE = 10
const TIDY_LEADS = [1, 2, DECADE / 2]
const TENTHS = 10
const POP_DURATION = 0.288
const POP_PEAK = 0.4
const POP_SCALE = 1.35
const LANDING_SCALE = 1.6

export function countScore(
  from: number,
  to: number,
  onTick: (value: number) => void
): gsap.core.Tween {
  const start = Math.floor(from)
  const end = Math.floor(to)
  const beats = countBeats(start, end)
  const last = Math.max(0, beats.length - 1)
  const duration = last * BEAT_GAP
  const counter = { beat: 0 }
  let next = 0

  function cross() {
    while (next < beats.length && next <= counter.beat) {
      onTick(beats[next])
      next++
    }
  }

  return gsap.to(counter, { beat: last, duration, ease: 'none', onStart: cross, onUpdate: cross })
}

function countBeats(start: number, end: number): number[] {
  if (end <= start) return []

  let step = 1

  while (beatCount(start, end, step) > MAX_BEATS) step = nextTidyStep(step)

  return beatsBy(start, end, step)
}

function beatCount(start: number, end: number, step: number): number {
  return Math.floor((end - 1) / step) - Math.floor(start / step) + 1
}

function beatsBy(start: number, end: number, step: number): number[] {
  const beats: number[] = []

  for (let value = (Math.floor(start / step) + 1) * step; value < end; value += step) {
    beats.push(value)
  }

  beats.push(end)

  return beats
}

function nextTidyStep(step: number): number {
  const exponent = Math.log10(step)
  const magnitude = DECADE ** Math.floor(exponent)
  const lead = TIDY_LEADS.indexOf(step / magnitude)
  const next_lead = TIDY_LEADS[lead + 1] ?? DECADE

  return next_lead * magnitude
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

export const popCount: Play = (el) => popTo(el, POP_SCALE)

export const popLanding: Play = (el) => popTo(el, LANDING_SCALE)

function popTo(el: HTMLElement, scale: number): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const rise = { scale, duration: POP_DURATION * POP_PEAK, ease: 'out' }
  const fall = { scale: 1, duration: POP_DURATION * (1 - POP_PEAK), ease: 'in-out' }

  timeline.fromTo(el, { scale: 1 }, rise)
  timeline.to(el, fall)
  timeline.set(el, { clearProps: 'transform,opacity' })

  return timeline
}
