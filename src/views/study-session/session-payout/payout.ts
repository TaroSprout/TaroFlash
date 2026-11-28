import { Rating } from 'ts-fsrs'
import type { CardReviewResult } from '@type/study-session'
import type { StudyEarnings } from '@/views/study-session/composables/use-study-rewards'

export type RatingSegment = {
  key: 'again' | 'hard' | 'good' | 'easy'
  palette: 'red' | 'orange' | 'green' | 'blue'
  rating: number
  count: number
}

export type PayoutAward = {
  key: 'base' | 'bonus'
  label_key: string
  amount: number
}

const SEGMENTS = [
  { key: 'again', palette: 'red', rating: Rating.Again },
  { key: 'hard', palette: 'orange', rating: Rating.Hard },
  { key: 'good', palette: 'green', rating: Rating.Good },
  { key: 'easy', palette: 'blue', rating: Rating.Easy }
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
    { key: 'base', label_key: 'session-summary.earnings.heading', amount: earnings.base },
    { key: 'bonus', label_key: 'session-summary.earnings.bonus-label', amount: earnings.bonus }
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
