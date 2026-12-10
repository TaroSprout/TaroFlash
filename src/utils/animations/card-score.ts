import { gsap } from 'gsap'
import type { Play } from '@/utils/motion/transition'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { driftFloater } from './balance-spend'
import { BUMP_RISE, bumpCount } from './count-bump'
import {
  bankScore,
  countScore,
  type BankHooks,
  type BankTargets,
  type ScoreValues
} from './session-header-score'

export type CardScoreSlot = {
  card: HTMLElement
  floater: HTMLElement
  fires: boolean
  firing: number
}

export type CardScoreSweep = {
  slots: readonly CardScoreSlot[]
  base: ScoreValues
}

export type CardScoreHooks = BankHooks & {
  onFire: (rung: number) => void
}

export const CARD_SCORE_FADE = DURATIONS[150].s

export const SWEEP_STEP = 0.18

const TENTHS = 10

export const cardScoreEnter: Play = (el) =>
  gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: CARD_SCORE_FADE, ease: 'out' })

export const cardScoreLeave: Play = (el) =>
  gsap.to(el, { opacity: 0, duration: CARD_SCORE_FADE, ease: 'out' })

export function sweepCardScore(
  { slots, base }: CardScoreSweep,
  label: BankTargets,
  hooks: CardScoreHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const count_up = countScore(0, base.points, hooks.onPoints)
  let cursor = CARD_SCORE_FADE
  let running = base
  let rung = 0

  timeline.add(count_up, cursor)
  cursor += count_up.duration()

  for (const slot of slots) {
    if (!slot.fires) {
      cursor += SWEEP_STEP
      continue
    }

    const fired = rung
    const bump = bumpCount(slot.card, () => hooks.onFire(fired))
    const to = raised(running, slot.firing)
    const count = bankScore({ from: running, to }, label, hooks)
    const drift = driftFloater(slot.floater, 'up')
    const counted = count.duration()

    timeline.add(bump, cursor)
    timeline.add(count, cursor)
    timeline.add(drift, cursor + BUMP_RISE)
    cursor += Math.max(SWEEP_STEP, counted)
    running = to
    rung++
  }

  timeline.set({}, {}, cursor)

  return timeline
}

function raised({ points, fortune }: ScoreValues, firing: number): ScoreValues {
  const raised_fortune = Math.round((fortune + firing) * TENTHS) / TENTHS

  return { points, fortune: raised_fortune }
}
