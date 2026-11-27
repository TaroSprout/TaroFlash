import { describe, expect, test } from 'vite-plus/test'
import { parseLandedPayout, parsePayout, payoutKey } from '@shared/rewards/payouts/payout.ts'
import { E1, landedRow, passedRow } from '../fixtures.js'

describe('parsePayout', () => {
  test('returns a valid row with only its four fields', () => {
    expect(parsePayout({ ...passedRow(E1), extra: 'x' })).toEqual(passedRow(E1))
  })

  test('accepts a session-bonus row on a session occasion', () => {
    const row = {
      event_id: E1,
      rule_key: 'study.session_completion_bonus',
      occasion: 'session:s1',
      amount: 1000
    }

    expect(parsePayout(row)).toEqual(row)
  })

  test.each([
    ['null', null],
    ['a string', 'x'],
    ['an unknown rule key', { ...passedRow(E1), rule_key: 'session_base' }],
    ['an invalid occasion', { ...passedRow(E1), occasion: 'junk' }],
    ['a missing event id', { ...passedRow(E1), event_id: undefined }],
    ['a non-string occasion', { ...passedRow(E1), occasion: 5 }],
    ['a non-numeric amount', { ...passedRow(E1), amount: '200' }],
    ['a NaN amount', { ...passedRow(E1), amount: NaN }]
  ])('returns null for %s', (_label, raw) => {
    expect(parsePayout(raw)).toBeNull()
  })
})

describe('parseLandedPayout', () => {
  test('returns a valid row with its four fields and before', () => {
    expect(parseLandedPayout({ ...landedRow(E1, 'c1', 's1', 1250), extra: 'x' })).toEqual(
      landedRow(E1, 'c1', 's1', 1250)
    )
  })

  test('keeps a before of zero', () => {
    expect(parseLandedPayout(landedRow(E1))).toEqual(landedRow(E1))
  })

  test.each([
    ['null', null],
    ['a missing before', passedRow(E1)],
    ['a string before', { ...landedRow(E1), before: '5' }],
    ['a NaN before', { ...landedRow(E1), before: NaN }],
    ['an invalid payout', { ...landedRow(E1), rule_key: 'session_base' }]
  ])('returns null for %s', (_label, raw) => {
    expect(parseLandedPayout(raw)).toBeNull()
  })
})

describe('payoutKey', () => {
  test('joins the rule key and occasion, ignoring event and amount', () => {
    const first = passedRow(E1)
    const second = { ...passedRow('other'), amount: 5 }

    expect(payoutKey(first)).toBe(payoutKey(second))
  })

  test('differs when the rule key differs', () => {
    const bonus = { ...passedRow(E1), rule_key: 'study.session_completion_bonus' }

    expect(payoutKey(bonus)).not.toBe(payoutKey(passedRow(E1)))
  })

  test('differs when the occasion differs', () => {
    expect(payoutKey(passedRow(E1, 'c1'))).not.toBe(payoutKey(passedRow(E1, 'c2')))
  })
})
