import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import {
  balanceAfter,
  balanceBefore,
  balanceSettled,
  buildAwards,
  dealSfx,
  payoutLabelOf,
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
  test('returns the four segments in again, hard, good, easy order', () => {
    const segments = ratingSegments([])

    expect(segments.map((s) => [s.key, s.count])).toEqual([
      ['again', 0],
      ['hard', 0],
      ['good', 0],
      ['easy', 0]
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

  test('returns one award per kind, pass clips first and hot streak in front', () => {
    const awards = buildAwards({ pass_clips: 3, close_calls: 2, hot_streaks: 1, balance: 50 })

    expect(awards.map((a) => [a.key, a.amount])).toEqual([
      ['award-pass-clip', 3],
      ['award-close-call', 2],
      ['award-hot-streak', 1]
    ])
  })

  test.each([
    [{ pass_clips: 3, close_calls: 0, hot_streaks: 0 }, [['award-pass-clip', 3]]],
    [{ pass_clips: 0, close_calls: 2, hot_streaks: 0 }, [['award-close-call', 2]]],
    [{ pass_clips: 0, close_calls: 0, hot_streaks: 4 }, [['award-hot-streak', 4]]],
    [
      { pass_clips: 5, close_calls: 0, hot_streaks: 2 },
      [
        ['award-pass-clip', 5],
        ['award-hot-streak', 2]
      ]
    ]
  ])('drops the kinds with a zero count: %o', (counts, expected) => {
    expect(buildAwards({ ...counts, balance: 50 }).map((a) => [a.key, a.amount])).toEqual(expected)
  })

  test('returns no awards when every count is 0', () => {
    expect(buildAwards({ pass_clips: 0, close_calls: 0, hot_streaks: 0, balance: 50 })).toEqual([])
  })
})

describe('payout / payoutLabelOf', () => {
  test.each([
    ['award-pass-clip', 'session-payout.pass-clips-card-label'],
    ['award-close-call', 'session-payout.close-call-card-label'],
    ['award-hot-streak', 'session-payout.hot-streak-card-label']
  ])('%s reads its own card label', (kind, key) => {
    expect(payoutLabelOf(kind)).toBe(key)
  })
})

describe('payout / totals', () => {
  test('totalEarned sums the award amounts', () => {
    expect(
      totalEarned(buildAwards({ pass_clips: 3, close_calls: 1, hot_streaks: 1, balance: 0 }))
    ).toBe(5)
  })

  test('totalEarned is 0 with no awards', () => {
    expect(totalEarned([])).toBe(0)
  })

  test('balanceAfter is the earnings balance', () => {
    expect(balanceAfter({ pass_clips: 3, close_calls: 1, hot_streaks: 1, balance: 50 })).toBe(50)
  })

  test('balanceAfter is 0 when earnings is null', () => {
    expect(balanceAfter(null)).toBe(0)
  })

  test('balanceBefore is the balance minus the summed award', () => {
    const earnings = { pass_clips: 3, close_calls: 1, hot_streaks: 1, balance: 50 }

    expect(balanceBefore(earnings, buildAwards(earnings))).toBe(45)
  })

  test('balanceBefore equals the balance when there are no awards', () => {
    const earnings = { pass_clips: 0, close_calls: 0, hot_streaks: 0, balance: 50 }

    expect(balanceBefore(earnings, buildAwards(earnings))).toBe(50)
  })

  test('balanceBefore never goes below 0 when the awards exceed the balance', () => {
    const earnings = { pass_clips: 3, close_calls: 1, hot_streaks: 1, balance: 2, settled: true }

    expect(balanceBefore(earnings, buildAwards(earnings))).toBe(0)
  })

  test.each([true, false])('balanceSettled follows earnings.settled of %s', (settled) => {
    expect(
      balanceSettled({ pass_clips: 1, close_calls: 0, hot_streaks: 0, balance: 5, settled })
    ).toBe(settled)
  })

  test('balanceSettled is false when earnings is null', () => {
    expect(balanceSettled(null)).toBe(false)
  })

  test('balanceBefore is 0 when earnings is null', () => {
    expect(balanceBefore(null, [])).toBe(0)
  })
})

describe('payout / dealSfx', () => {
  test('climbs one deal rung per step', () => {
    expect([0, 1, 2, 3, 4].map(dealSfx)).toEqual([
      'payout.deal-1',
      'payout.deal-2',
      'payout.deal-3',
      'payout.deal-4',
      'payout.deal-5'
    ])
  })

  test('clamps at the top rung', () => {
    expect(dealSfx(5)).toBe('payout.deal-5')
    expect(dealSfx(9)).toBe('payout.deal-5')
  })
})
