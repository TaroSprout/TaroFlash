import { Rating } from 'ts-fsrs'
import type { CardReviewResult } from '@type/study-session'
import type { StudyEarnings } from '@/views/study-session/composables/use-study-rewards'

export type RatingSegment = {
  key: 'again' | 'hard' | 'good' | 'easy'
  rating: number
  count: number
}

export type PayoutAward = {
  key: 'base' | 'bonus'
  amount: number
}

const SEGMENTS = [
  { key: 'again', rating: Rating.Again },
  { key: 'hard', rating: Rating.Hard },
  { key: 'good', rating: Rating.Good },
  { key: 'easy', rating: Rating.Easy }
] as const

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
    { key: 'base', amount: earnings.base },
    { key: 'bonus', amount: earnings.bonus }
  ]

  return awards.filter((award) => award.amount > 0)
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
