import { describe, expect, test } from 'vite-plus/test'
import { parseBucket, parseBucketRows } from '@shared/rewards/engine/bucket-rows.ts'
import { E1, E2, E3, finished, incoming, passedRow, rated } from '../fixtures.js'

describe('parseBucketRows', () => {
  test('keeps valid events and payouts in loaded order', () => {
    const { events, payouts } = parseBucketRows({
      events: [rated(E1, 'c1'), finished(E2)],
      payouts: [passedRow(E1)]
    })

    expect(events.map(({ id }) => id)).toEqual([E1, E2])
    expect(payouts).toEqual([passedRow(E1)])
  })

  test('drops unparseable events, unknown types, and incomplete payloads', () => {
    const incomplete = incoming(E2, 'card.rated', { card_id: 'c2', session_id: 's1', rating: 3 })
    const { events } = parseBucketRows({
      events: [null, 'x', { id: 'nope' }, incomplete, incoming(E3, 'bogus', {}), rated(E1, 'c1')],
      payouts: []
    })

    expect(events.map(({ id }) => id)).toEqual([E1])
  })

  test('drops payout rows with an unknown rule key, bad occasion, or no object', () => {
    const { payouts } = parseBucketRows({
      events: [],
      payouts: [
        passedRow(E1),
        { ...passedRow(E2), rule_key: 'session_base' },
        { ...passedRow(E3), occasion: 'junk' },
        null
      ]
    })

    expect(payouts).toEqual([passedRow(E1)])
  })

  test('keeps the first payout when a rule key and occasion repeat', () => {
    const { payouts } = parseBucketRows({
      events: [],
      payouts: [passedRow(E1, 'c1'), { ...passedRow(E2, 'c1'), amount: 50 }, passedRow(E3, 'c2')]
    })

    expect(payouts).toEqual([passedRow(E1, 'c1'), passedRow(E3, 'c2')])
  })

  test('is empty for empty rows', () => {
    expect(parseBucketRows({ events: [], payouts: [] })).toEqual({ events: [], payouts: [] })
  })
})

describe('parseBucket', () => {
  test('accepts an object holding events and payouts arrays', () => {
    const raw = { events: [rated(E1, 'c1')], payouts: [passedRow(E1)] }

    expect(parseBucket(raw)).toEqual(raw)
  })

  test.each([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['missing payouts', { events: [] }],
    ['missing events', { payouts: [] }],
    ['non-array events', { events: {}, payouts: [] }],
    ['non-array payouts', { events: [], payouts: 'x' }]
  ])('rejects %s', (_label, raw) => {
    expect(parseBucket(raw)).toBeNull()
  })
})
