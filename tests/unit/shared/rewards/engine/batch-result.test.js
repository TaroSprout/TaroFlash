import { describe, expect, test } from 'vite-plus/test'
import { addDuplicate, addNewEvent, isDuplicate } from '@shared/rewards/engine/batch-result.ts'
import { addEventToHistory, EMPTY_HISTORY } from '@shared/rewards/engine/history.ts'
import { E1, E2, E3, ev, passedRow, rated } from '../fixtures.js'

const S1 = 'session:s1'

function emptyResult(overrides = {}) {
  return {
    history: EMPTY_HISTORY,
    newPayouts: [],
    newEvents: [],
    bucketsByEvent: {},
    duplicates: [],
    skipped: [],
    ...overrides
  }
}

describe('isDuplicate', () => {
  test('is false for an event seen nowhere', () => {
    expect(isDuplicate(emptyResult(), ev(rated(E1, 'c1')))).toBe(false)
  })

  test('is true for an event already in history', () => {
    const event = ev(rated(E1, 'c1'))
    const history = addEventToHistory(EMPTY_HISTORY, { event, buckets: [S1] })

    expect(isDuplicate(emptyResult({ history }), event)).toBe(true)
  })

  test('is true for an event already accepted earlier in the batch', () => {
    const event = ev(rated(E1, 'c1'))

    expect(isDuplicate(emptyResult({ newEvents: [event] }), ev(rated(E1, 'c2')))).toBe(true)
  })
})

describe('addDuplicate', () => {
  test('appends the event id to duplicates and nothing else', () => {
    const start = emptyResult({ duplicates: [E1] })
    const next = addDuplicate(start, ev(rated(E2, 'c1')))

    expect(next).toEqual({ ...start, duplicates: [E1, E2] })
  })
})

describe('addNewEvent', () => {
  test('records the event, its buckets, the new history, and the new payouts', () => {
    const event = ev(rated(E1, 'c1'))
    const history = addEventToHistory(EMPTY_HISTORY, { event, buckets: [S1] })
    const newPayouts = [passedRow(E1)]
    const next = addNewEvent(emptyResult(), { event, buckets: [S1], history, newPayouts })

    expect(next.newEvents).toEqual([event])
    expect(next.bucketsByEvent).toEqual({ [E1]: [S1] })
    expect(next.history).toBe(history)
    expect(next.newPayouts).toEqual(newPayouts)
  })

  test('appends to what the result already holds', () => {
    const first = ev(rated(E1, 'c1'))
    const second = ev(rated(E2, 'c2'))
    const start = emptyResult({
      newEvents: [first],
      newPayouts: [passedRow(E1)],
      bucketsByEvent: { [E1]: [S1] },
      duplicates: [E3],
      skipped: ['x']
    })
    const next = addNewEvent(start, {
      event: second,
      buckets: [S1],
      history: EMPTY_HISTORY,
      newPayouts: [passedRow(E2, 'c2')]
    })

    expect(next.newEvents).toEqual([first, second])
    expect(next.newPayouts).toEqual([passedRow(E1), passedRow(E2, 'c2')])
    expect(next.bucketsByEvent).toEqual({ [E1]: [S1], [E2]: [S1] })
    expect(next.duplicates).toEqual([E3])
    expect(next.skipped).toEqual(['x'])
  })
})
