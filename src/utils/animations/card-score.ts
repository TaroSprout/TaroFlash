import { gsap } from 'gsap'
import type { Play } from '@/utils/motion/transition'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { driftFloater } from './balance-spend'
import { bumpCount } from './count-bump'
import {
  bankScore,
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
  from: ScoreValues
}

export const CARD_SCORE_FADE = DURATIONS[150].s

export const SWEEP_STEP = 0.18

const TENTHS = 10

export const cardScoreEnter: Play = (el) =>
  gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: CARD_SCORE_FADE, ease: 'out' })

export const cardScoreLeave: Play = (el) =>
  gsap.to(el, { opacity: 0, duration: CARD_SCORE_FADE, ease: 'out' })

export function sweepCardScore(
  { slots, from }: CardScoreSweep,
  label: BankTargets,
  hooks: BankHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  let cursor = CARD_SCORE_FADE
  let running = from

  for (const slot of slots) {
    const bump = bumpCount(slot.card, noPeak)

    timeline.add(bump, cursor)

    if (!slot.fires) {
      cursor += SWEEP_STEP
      continue
    }

    const to = raised(running, slot.firing)
    const count = bankScore({ from: running, to }, label, hooks)
    const drift = driftFloater(slot.floater, 'up')
    const counted = count.duration()

    timeline.add(count, cursor)
    timeline.add(drift, cursor)
    cursor += Math.max(SWEEP_STEP, counted)
    running = to
  }

  timeline.set({}, {}, cursor)

  return timeline
}

function raised({ points, fortune }: ScoreValues, firing: number): ScoreValues {
  const raised_fortune = Math.round((fortune + firing) * TENTHS) / TENTHS

  return { points, fortune: raised_fortune }
}

function noPeak() {}
