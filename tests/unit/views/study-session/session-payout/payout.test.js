import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import {
  balanceAfter,
  balanceBefore,
  balanceSettled,
  buildAwards,
  ratingOf,
  ratingSegments,
  totalEarned
} from '@/views/study-session/session-payout/payout'

function makeResult(overrides = {}) {
  return {
    card_id: 1,
    is_new: false,
    before_interval: 1,
    after_interval: 2,
    lapses: 0,
    passed: true,
    ...overrides
  }
}

describe('payout / ratingOf', () => {
  test('returns the recorded rating when present', () => {
    expect(ratingOf(makeResult({ rating: Rating.Easy, passed: true }))).toBe(Rating.Easy)
    expect(ratingOf(makeResult({ rating: Rating.Hard, passed: true }))).toBe(Rating.Hard)
  })

  test('a recorded Again wins over passed: true', () => {
    expect(ratingOf(makeResult({ rating: Rating.Again, passed: true }))).toBe(Rating.Again)
  })

  test('falls back to Good when the rating is missing and the card passed', () => {
    expect(ratingOf(makeResult({ passed: true }))).toBe(Rating.Good)
  })

  test('falls back to Again when the rating is missing and the card failed', () => {
    expect(ratingOf(makeResult({ passed: false }))).toBe(Rating.Again)
  })
})

describe('payout / ratingSegments', () => {
  test('returns the four segments in again, hard, good, easy order with their palettes', () => {
    const segments = ratingSegments([])

    expect(segments.map((s) => [s.key, s.palette, s.count])).toEqual([
      ['again', 'red', 0],
      ['hard', 'orange', 0],
      ['good', 'green', 0],
      ['easy', 'blue', 0]
    ])
  })

  test('counts each result under its rating', () => {
    const segments = ratingSegments([
      makeResult({ rating: Rating.Again, passed: false }),
      makeResult({ rating: Rating.Again, passed: false }),
      makeResult({ rating: Rating.Hard }),
      makeResult({ rating: Rating.Good }),
      makeResult({ rating: Rating.Easy }),
      makeResult({ rating: Rating.Easy })
    ])

    expect(segments.map((s) => s.count)).toEqual([2, 1, 1, 2])
  })

  test('counts results with no rating by the passed fallback', () => {
    const segments = ratingSegments([makeResult({ passed: true }), makeResult({ passed: false })])

    expect(segments.map((s) => s.count)).toEqual([1, 0, 1, 0])
  })
})

describe('payout / buildAwards', () => {
  test('returns no awards when earnings is null', () => {
    expect(buildAwards(null)).toEqual([])
  })

  test('returns base then bonus when both are positive', () => {
    const awards = buildAwards({ base: 3, bonus: 2, balance: 50 })

    expect(awards.map((a) => [a.key, a.amount])).toEqual([
      ['base', 3],
      ['bonus', 2]
    ])
  })

  test('omits the base award when base is 0', () => {
    expect(buildAwards({ base: 0, bonus: 2, balance: 50 }).map((a) => a.key)).toEqual(['bonus'])
  })

  test('omits the bonus award when bonus is 0', () => {
    expect(buildAwards({ base: 3, bonus: 0, balance: 50 }).map((a) => a.key)).toEqual(['base'])
  })

  test('returns no awards when both are 0', () => {
    expect(buildAwards({ base: 0, bonus: 0, balance: 50 })).toEqual([])
  })
})

describe('payout / totals', () => {
  test('totalEarned sums the award amounts', () => {
    expect(totalEarned(buildAwards({ base: 3, bonus: 2, balance: 0 }))).toBe(5)
  })

  test('totalEarned is 0 with no awards', () => {
    expect(totalEarned([])).toBe(0)
  })

  test('balanceAfter is the earnings balance', () => {
    expect(balanceAfter({ base: 3, bonus: 2, balance: 50 })).toBe(50)
  })

  test('balanceAfter is 0 when earnings is null', () => {
    expect(balanceAfter(null)).toBe(0)
  })

  test('balanceBefore is the balance minus base and bonus', () => {
    const earnings = { base: 3, bonus: 2, balance: 50 }

    expect(balanceBefore(earnings, buildAwards(earnings))).toBe(45)
  })

  test('balanceBefore equals the balance when there are no awards', () => {
    const earnings = { base: 0, bonus: 0, balance: 50 }

    expect(balanceBefore(earnings, buildAwards(earnings))).toBe(50)
  })

  test('balanceBefore never goes below 0 when the awards exceed the balance', () => {
    const earnings = { base: 3, bonus: 2, balance: 2, settled: true }

    expect(balanceBefore(earnings, buildAwards(earnings))).toBe(0)
  })

  test.each([true, false])('balanceSettled follows earnings.settled of %s', (settled) => {
    expect(balanceSettled({ base: 1, bonus: 0, balance: 5, settled })).toBe(settled)
  })

  test('balanceSettled is false when earnings is null', () => {
    expect(balanceSettled(null)).toBe(false)
  })

  test('balanceBefore is 0 when earnings is null', () => {
    expect(balanceBefore(null, [])).toBe(0)
  })
})
