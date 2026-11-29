import { Rating } from 'ts-fsrs'
import type { CardReviewResult } from '@type/study-session'
import type { SfxRole } from '@/sfx/roles'
import { closeCall, hotStreak, passClip, REWARDS, type RewardKey } from '@shared/rewards'

export type RatingSegment = {
  key: 'again' | 'hard' | 'good' | 'easy'
  rating: number
  count: number
}

export type PayoutAward = {
  key: RewardKey
  amount: number
}

export type PayoutTally = {
  correct: number
  total: number
  new_count: number
}

export type PayoutEarnings = {
  awards: Record<RewardKey, number>
  balance: number
  settled: boolean
}

const SEGMENTS = [
  { key: 'again', rating: Rating.Again },
  { key: 'hard', rating: Rating.Hard },
  { key: 'good', rating: Rating.Good },
  { key: 'easy', rating: Rating.Easy }
] as const

const DEAL_SFX = [
  'payout.deal-1',
  'payout.deal-2',
  'payout.deal-3',
  'payout.deal-4',
  'payout.deal-5'
] as const satisfies readonly SfxRole[]

const LABELS: Record<RewardKey, string> = {
  [passClip.key]: 'session-payout.pass-clips-card-label',
  [closeCall.key]: 'session-payout.close-call-card-label',
  [hotStreak.key]: 'session-payout.hot-streak-card-label'
}

export function ratingOf(result: CardReviewResult) {
  return result.rating ?? (result.passed ? Rating.Good : Rating.Again)
}

export function ratingSegments(results: CardReviewResult[]): RatingSegment[] {
  return SEGMENTS.map((segment) => ({
    ...segment,
    count: results.filter((result) => ratingOf(result) === segment.rating).length
  }))
}

export function buildAwards(earnings: PayoutEarnings | null): PayoutAward[] {
  if (!earnings) return []

  const awards: PayoutAward[] = REWARDS.map((reward) => ({
    key: reward.key,
    amount: earnings.awards[reward.key]
  }))

  return awards.filter((award) => award.amount > 0)
}

export function payoutLabelOf(key: RewardKey) {
  return LABELS[key]
}

export function totalEarned(awards: PayoutAward[]) {
  return awards.reduce((sum, award) => sum + award.amount, 0)
}

export function balanceAfter(earnings: PayoutEarnings | null) {
  return earnings?.balance ?? 0
}

export function balanceSettled(earnings: PayoutEarnings | null) {
  return earnings?.settled ?? false
}

export function balanceBefore(earnings: PayoutEarnings | null, awards: PayoutAward[]) {
  return Math.max(0, balanceAfter(earnings) - totalEarned(awards))
}

export function dealSfx(step: number): SfxRole {
  const rung = Math.min(step, DEAL_SFX.length - 1)

  return DEAL_SFX[rung]!
}
