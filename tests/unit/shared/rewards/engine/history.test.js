import { describe, expect, test } from 'vite-plus/test'
import {
  addEventToHistory,
  addUnpaidPayouts,
  EMPTY_HISTORY,
  hasEvent
} from '@shared/rewards/engine/history.ts'
import { E1, E2, E3, ev, passedRow, rated } from '../fixtures.js'

const S1 = 'session:s1'
const S2 = 'session:s2'

describe('addEventToHistory', () => {
  test('appends the event to each of its buckets', () => {
    const event = ev(rated(E1, 'c1'))
    const history = addEventToHistory(EMPTY_HISTORY, { event, buckets: [S1, S2] })

    expect(history.eventsByBucket).toEqual({ [S1]: [event], [S2]: [event] })
  })

  test('keeps arrival order within a bucket', () => {
    const first = ev(rated(E1, 'c1'))
    const second = ev(rated(E2, 'c2'))
    const one = addEventToHistory(EMPTY_HISTORY, { event: first, buckets: [S1] })
    const two = addEventToHistory(one, { event: second, buckets: [S1] })

    expect(two.eventsByBucket[S1]).toEqual([first, second])
  })

  test('does not mutate the history it was given', () => {
    const event = ev(rated(E1, 'c1'))
    const before = addEventToHistory(EMPTY_HISTORY, { event, buckets: [S1] })

    addEventToHistory(before, { event: ev(rated(E2, 'c2')), buckets: [S1] })

    expect(before.eventsByBucket[S1]).toEqual([event])
    expect(EMPTY_HISTORY.eventsByBucket).toEqual({})
  })

  test('keeps the payouts already held', () => {
    const payouts = [passedRow(E1)]
    const history = addEventToHistory(
      { ...EMPTY_HISTORY, payouts },
      {
        event: ev(rated(E2, 'c2')),
        buckets: [S1]
      }
    )

    expect(history.payouts).toEqual(payouts)
  })
})

describe('addUnpaidPayouts', () => {
  test('adds payouts nobody has been paid for and reports them as new', () => {
    const payout = passedRow(E1)
    const { history, newPayouts } = addUnpaidPayouts(EMPTY_HISTORY, [payout])

    expect(newPayouts).toEqual([payout])
    expect(history.payouts).toEqual([payout])
  })

  test('drops a payout already held for the same rule key and occasion', () => {
    const held = { ...EMPTY_HISTORY, payouts: [passedRow(E1)] }
    const repeat = { ...passedRow(E2), amount: 999 }
    const { history, newPayouts } = addUnpaidPayouts(held, [repeat])

    expect(newPayouts).toEqual([])
    expect(history.payouts).toEqual([passedRow(E1)])
  })

  test('keeps a payout under another rule key on the same occasion', () => {
    const held = { ...EMPTY_HISTORY, payouts: [passedRow(E1)] }
    const other = { ...passedRow(E2), rule_key: 'study.session_completion_bonus' }

    expect(addUnpaidPayouts(held, [other]).newPayouts).toEqual([other])
  })

  test('keeps a payout on another occasion under the same rule key', () => {
    const held = { ...EMPTY_HISTORY, payouts: [passedRow(E1, 'c1')] }
    const other = passedRow(E2, 'c2')

    expect(addUnpaidPayouts(held, [other]).newPayouts).toEqual([other])
  })

  test('does not mutate the history it was given', () => {
    addUnpaidPayouts(EMPTY_HISTORY, [passedRow(E1)])

    expect(EMPTY_HISTORY.payouts).toEqual([])
  })
})

describe('hasEvent', () => {
  test('finds an event id in any bucket', () => {
    const history = addEventToHistory(EMPTY_HISTORY, {
      event: ev(rated(E1, 'c1')),
      buckets: [S2]
    })

    expect(hasEvent(history, E1)).toBe(true)
    expect(hasEvent(history, E3)).toBe(false)
  })

  test('is false for an empty history', () => {
    expect(hasEvent(EMPTY_HISTORY, E1)).toBe(false)
  })
})
