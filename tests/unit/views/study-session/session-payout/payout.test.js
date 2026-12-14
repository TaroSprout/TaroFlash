import { describe, test, expect } from 'vite-plus/test'
import {
  buildAwards,
  buildLoot,
  payoutMarks,
  payoutResultOf,
  rowLabelOf,
  trackEnd
} from '@/views/study-session/session-payout/payout'
import { outcomeOf } from '@/composables/study-session'
import { testOutcome, testRound, testStanding } from '@tests/fixtures/study-session'

function result(points, fortune = 1, target = 1000) {
  const score = { points, fortune }
  const round = testRound({ score, target, ending: { played_out: false } })
  const outcome = outcomeOf({ session_id: 's1', round })

  const standing = testStanding({ score, target })

  return payoutResultOf(outcome, standing)
}

const CLEARED = { key: 'study.round_cleared', clips: 10 }

const ladder = (clips, reach) => ({ key: 'study.score_ladder', clips, reach })

describe('payout / payoutResultOf', () => {
  test('reads the round standing, and the rung the outcome paid', () => {
    const score = { points: 400, fortune: 1.5 }
    const outcome = testOutcome({ score, target: 1000, bonuses: [ladder(4, 0.5)] })

    const standing = testStanding({ score, target: 1000 })

    expect(payoutResultOf(outcome, standing)).toEqual({
      points: 400,
      fortune: 1.5,
      score: 600,
      target: 1000,
      reached: false,
      rung_reach: 0.5
    })
  })

  test('reads no rung from an outcome that paid no ladder step', () => {
    const outcome = testOutcome({ bonuses: [CLEARED] })

    expect(payoutResultOf(outcome, testStanding()).rung_reach).toBeNull()
  })

  test('falls back to no points at the base fortune against no target', () => {
    expect(payoutResultOf(null, null)).toEqual({
      points: 0,
      fortune: 1,
      score: 0,
      target: 0,
      reached: false,
      rung_reach: null
    })
  })

  test('keeps the score against no target when a session has no outcome', () => {
    const standing = testStanding({ score: { points: 900, fortune: 1.5 }, target: 1000 })

    expect(payoutResultOf(null, standing)).toEqual({
      points: 900,
      fortune: 1.5,
      score: 1350,
      target: 0,
      reached: false,
      rung_reach: null
    })
  })

  test('marks a round short of its target as not reaching it', () => {
    expect(result(999).reached).toBe(false)
    expect(result(1000).reached).toBe(true)
  })
})

describe('payout / buildAwards', () => {
  test('returns no awards with no bonuses', () => {
    expect(buildAwards([])).toEqual([])
  })

  test('pays a below-target step as the one award, with its percent', () => {
    expect(buildAwards([ladder(4, 0.5)])).toEqual([
      { key: 'study.score_ladder', amount: 4, params: { percent: 50 } }
    ])
  })

  test('pays the clear alone, with no params', () => {
    expect(buildAwards([CLEARED])).toEqual([{ key: 'study.round_cleared', amount: 10, params: {} }])
  })

  test('lists one row per bonus, the clear first', () => {
    expect(buildAwards([CLEARED, ladder(10, 1.5)])).toEqual([
      { key: 'study.round_cleared', amount: 10, params: {} },
      { key: 'study.score_ladder', amount: 10, params: { percent: 150 } }
    ])
  })

  test('pays the last card and synergy with no params, after the ladder', () => {
    const bonuses = [
      CLEARED,
      ladder(2, 1.1),
      { key: 'study.last_card', clips: 5 },
      { key: 'study.synergy', clips: 4, count: 3 }
    ]

    expect(buildAwards(bonuses).slice(2)).toEqual([
      { key: 'study.last_card', amount: 5, params: {} },
      { key: 'study.synergy', amount: 4, params: {} }
    ])
  })

  test('rounds the rung percent to a whole number', () => {
    const [award] = buildAwards([ladder(2, 1.1)])

    expect(award.params.percent).toBe(110)
  })
})

describe('payout / rowLabelOf', () => {
  test('the score ladder reads its own row label', () => {
    expect(rowLabelOf('study.score_ladder')).toBe('session-payout.award-row.score-ladder-label')
  })

  test('the round clear reads its own row label', () => {
    expect(rowLabelOf('study.round_cleared')).toBe('session-payout.award-row.round-cleared-label')
  })

  test('the last card reads its own row label', () => {
    expect(rowLabelOf('study.last_card')).toBe('session-payout.award-row.last-card-label')
  })

  test('synergy reads its own row label', () => {
    expect(rowLabelOf('study.synergy')).toBe('session-payout.award-row.synergy-label')
  })
})

describe('payout / trackEnd', () => {
  test('ends at the target below it', () => {
    expect(trackEnd(result(800))).toBe(1)
  })

  test('ends at the next rung when the score lands exactly on the target', () => {
    expect(trackEnd(result(1000))).toBe(1.1)
  })

  test('ends at the first overshoot rung short of it', () => {
    expect(trackEnd(result(1050))).toBe(1.1)
  })

  test('ends at the next rung between rungs', () => {
    expect(trackEnd(result(1200))).toBe(1.25)
  })

  test('ends at the rung above when the score lands exactly on a rung', () => {
    expect(trackEnd(result(1100))).toBe(1.25)
  })

  test('ends at the score itself on the top rung', () => {
    expect(trackEnd(result(1500))).toBe(1.5)
  })

  test('ends at the score itself past the top rung', () => {
    expect(trackEnd(result(1800))).toBe(1.8)
  })

  test('ends at the target without one', () => {
    expect(trackEnd(result(500, 1, 0))).toBe(1)
  })
})

describe('payout / payoutMarks', () => {
  test('marks the target, the reached rung and the score', () => {
    expect(payoutMarks(result(1250))).toEqual([
      { at: 1, label: '1,000', rank: 1, is_milestone: true, icon: 'award' },
      { at: 1.25, label: '125%', rank: 2, is_milestone: true },
      { at: 1.25, label: '1,250', rank: 0, is_milestone: false, icon: 'star' }
    ])
  })

  test('marks the score times the fortune, floored', () => {
    const score = payoutMarks(result(601, 1.5)).at(-1)

    expect(score).toEqual({ at: 0.9015, label: '901', rank: 0, is_milestone: false, icon: 'star' })
  })

  test('marks no rung on the target itself', () => {
    expect(payoutMarks(result(1000))).toEqual([
      { at: 1, label: '1,000', rank: 1, is_milestone: true, icon: 'award' },
      { at: 1, label: '1,000', rank: 0, is_milestone: false, icon: 'star' }
    ])
  })

  test('skips the rung below the first one', () => {
    expect(payoutMarks(result(100))).toEqual([
      { at: 1, label: '1,000', rank: 1, is_milestone: true, icon: 'award' },
      { at: 0.1, label: '100', rank: 0, is_milestone: false, icon: 'star' }
    ])
  })

  test('marks a rung short of the target too', () => {
    expect(payoutMarks(result(750))).toEqual([
      { at: 1, label: '1,000', rank: 1, is_milestone: true, icon: 'award' },
      { at: 0.75, label: '75%', rank: 2, is_milestone: true },
      { at: 0.75, label: '750', rank: 0, is_milestone: false, icon: 'star' }
    ])
  })

  test('badges the target with an award and the score with a star, leaving the rung bare', () => {
    const icons = payoutMarks(result(1250)).map((mark) => mark.icon)

    expect(icons).toEqual(['award', undefined, 'star'])
  })

  test('marks nothing without a target', () => {
    expect(payoutMarks(result(500, 1, 0))).toEqual([])
  })
})

describe('buildLoot', () => {
  test('is empty with no drops', () => {
    expect(buildLoot([])).toEqual([])
  })

  test('collapses repeated drops into one item with a count, in first-drop order', () => {
    expect(buildLoot(['grit', 'redemption', 'grit'])).toEqual([
      { key: 'grit', count: 2 },
      { key: 'redemption', count: 1 }
    ])
  })
})
