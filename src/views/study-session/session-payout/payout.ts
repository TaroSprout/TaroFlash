import { Rating } from 'ts-fsrs'
import type { CardReviewResult } from '@type/study-session'
import type { StudyEarnings } from '@/views/study-session/composables/use-study-rewards'
import type { SfxRole } from '@/sfx/roles'
import type { AwardKind } from '@/views/study-session/award-announcement'

export type RatingSegment = {
  key: 'again' | 'hard' | 'good' | 'easy'
  rating: number
  count: number
}

export type PayoutAward = {
  key: AwardKind
  amount: number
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

const LABELS: Record<AwardKind, string> = {
  'award-pass-clip': 'session-payout.pass-clips-card-label',
  'award-close-call': 'session-payout.close-call-card-label',
  'award-hot-streak': 'session-payout.hot-streak-card-label'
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

export function buildAwards(earnings: StudyEarnings | null): PayoutAward[] {
  if (!earnings) return []

  const awards: PayoutAward[] = [
    { key: 'award-pass-clip', amount: earnings.pass_clips },
    { key: 'award-close-call', amount: earnings.close_calls },
    { key: 'award-hot-streak', amount: earnings.hot_streaks }
  ]

  return awards.filter((award) => award.amount > 0)
}

export function payoutLabelOf(kind: AwardKind) {
  return LABELS[kind]
}

export function totalEarned(awards: PayoutAward[]) {
  return awards.reduce((sum, award) => sum + award.amount, 0)
}

export function balanceAfter(earnings: StudyEarnings | null) {
  return earnings?.balance ?? 0
}

export function balanceSettled(earnings: StudyEarnings | null) {
  return earnings?.settled ?? false
}

export function balanceBefore(earnings: StudyEarnings | null, awards: PayoutAward[]) {
  return Math.max(0, balanceAfter(earnings) - totalEarned(awards))
}

export function dealSfx(step: number): SfxRole {
  const rung = Math.min(step, DEAL_SFX.length - 1)

  return DEAL_SFX[rung]!
}
