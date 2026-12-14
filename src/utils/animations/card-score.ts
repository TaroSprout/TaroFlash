import { gsap } from 'gsap'
import type { SlottedKey } from '@shared/powerups'
import type { PayoutStep, RoundScore } from '@type/study-session'
import type { Play } from '@/utils/motion/transition'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { wallSeconds } from '@/utils/motion/wall-clock'
import { driftFloater } from './balance-spend'
import { BUMP_RISE, bumpCount } from './count-bump'
import { bankScore, countScore, type BankHooks, type BankTargets } from './session-header-score'

export type CardScoreSlot = {
  card: HTMLElement
  floater: HTMLElement
  total: RoundScore | null
}

export type CardScoreSlotTargets = {
  cards: readonly HTMLElement[]
  floaters: readonly HTMLElement[]
}

export type FiredBank = {
  slots: readonly CardScoreSlot[]
  from: RoundScore
  to: RoundScore
}

export type CardScoreSweep = {
  slots: readonly CardScoreSlot[]
  base: RoundScore
}

export type CardScoreHooks = BankHooks & {
  onFire: (rung: number) => void
}

export const CARD_SCORE_FADE = DURATIONS[150].s

export const SWEEP_STEP = 0.18

export const FIRED_BANK_LEAD = 0.35

export const BANK_COUNTED = 'counted'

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
    if (!slot.total) {
      cursor += SWEEP_STEP
      continue
    }

    const fire = fireSlot(slot, rung, hooks.onFire)
    const count = bankScore({ from: running, to: slot.total }, label, hooks)
    const counted = count.duration()

    timeline.add(fire, cursor)
    timeline.add(count, cursor)
    cursor += Math.max(SWEEP_STEP, counted)
    running = slot.total
    rung++
  }

  timeline.set({}, {}, cursor)

  return timeline
}

export function bankFiredScore(
  { slots, from, to }: FiredBank,
  label: BankTargets,
  hooks: CardScoreHooks
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const firing = slots.filter((slot) => slot.total !== null)
  const count = bankScore({ from, to }, label, hooks)
  const lead = firing.length > 0 ? wallSeconds(FIRED_BANK_LEAD) : 0
  const last_pop = lead + Math.max(0, firing.length - 1) * SWEEP_STEP

  firing.forEach((slot, rung) => {
    const fire = fireSlot(slot, rung, hooks.onFire)

    timeline.add(fire, lead + rung * SWEEP_STEP)
  })
  const count_at = firing.length > 0 ? last_pop + BUMP_RISE : 0

  timeline.add(count, count_at)
  timeline.addLabel(BANK_COUNTED, count_at + count.duration())

  return timeline
}

export function cardScoreSlots(
  loadout: readonly SlottedKey[],
  { cards, floaters }: CardScoreSlotTargets,
  steps: readonly PayoutStep[]
): CardScoreSlot[] {
  return loadout.flatMap((key, slot) => {
    const card = cards[slot]
    const floater = floaters[slot]
    const fired = steps.find((step) => step.firing.key === key)

    if (!card || !floater) return []

    return [{ card, floater, total: fired?.total ?? null }]
  })
}

function fireSlot(
  slot: CardScoreSlot,
  rung: number,
  onFire: (rung: number) => void
): gsap.core.Timeline {
  const timeline = gsap.timeline()
  const bump = bumpCount(slot.card, () => onFire(rung))
  const drift = driftFloater(slot.floater, 'up')

  timeline.add(bump, 0)
  timeline.add(drift, BUMP_RISE)

  return timeline
}
