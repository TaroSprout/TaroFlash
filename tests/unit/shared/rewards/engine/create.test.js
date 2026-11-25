import { describe, expect, test } from 'vite-plus/test'
import { createEngine } from '@shared/rewards/engine/create.ts'
import { key } from '@shared/rewards/keys/reward-keys.ts'
import { E1, E2, E3, E4, ev, passedRow, rated } from '../fixtures.js'

const BUCKET = 'session:x'

function countingRule() {
  return {
    key: 'study.card_passed',
    triggers: ['card.rated'],
    inputs: ['card.rated'],
    bucket: () => BUCKET,
    apply: (events) => {
      const last = events.at(-1)

      return [
        {
          occasion: key('cardPass', { session: 's1', card: last.payload.card_id }),
          amount: events.length
        }
      ]
    }
  }
}

function stubRule(bucket) {
  return {
    key: 'study.card_passed',
    triggers: ['card.rated'],
    inputs: ['card.rated'],
    bucket: () => bucket,
    apply: () => []
  }
}

const EMPTY_ROWS = { events: [], payouts: [] }
const NO_SKIPS = (events) => ({ events: events.map(ev), skipped: [] })

describe('createEngine().bucketsFor', () => {
  test('returns distinct buckets from several rules in rule order', () => {
    const engine = createEngine([stubRule('session:x'), stubRule('session:y')])

    expect(engine.bucketsFor([ev(rated(E1, 'c1'))])).toEqual(['session:x', 'session:y'])
  })
})

describe('createEngine().applyBatch', () => {
  test('folds events in order, each seeing the history the earlier ones built', () => {
    const engine = createEngine([countingRule()])
    const result = engine.applyBatch(
      EMPTY_ROWS,
      NO_SKIPS([rated(E1, 'c1'), rated(E2, 'c2'), rated(E3, 'c3')])
    )

    expect(result.newPayouts.map(({ event_id, amount }) => [event_id, amount])).toEqual([
      [E1, 1],
      [E2, 2],
      [E3, 3]
    ])
    expect(result.newEvents.map(({ id }) => id)).toEqual([E1, E2, E3])
  })

  test('seeds the fold with the history rows', () => {
    const engine = createEngine([countingRule()])
    const rows = { events: [rated(E1, 'c1')], payouts: [] }
    const result = engine.applyBatch(rows, NO_SKIPS([rated(E2, 'c2')]))

    expect(result.newPayouts.map(({ amount }) => amount)).toEqual([2])
  })

  test('maps each new event to its buckets in bucketsByEvent', () => {
    const engine = createEngine([stubRule('session:x'), stubRule('session:y')])
    const result = engine.applyBatch(EMPTY_ROWS, NO_SKIPS([rated(E1, 'c1'), rated(E2, 'c2')]))

    expect(result.bucketsByEvent).toEqual({
      [E1]: ['session:x', 'session:y'],
      [E2]: ['session:x', 'session:y']
    })
  })

  test('reports an event already in history as a duplicate without paying it', () => {
    const engine = createEngine([countingRule()])
    const rows = { events: [rated(E1, 'c1')], payouts: [] }
    const result = engine.applyBatch(rows, NO_SKIPS([rated(E1, 'c1')]))

    expect(result.duplicates).toEqual([E1])
    expect(result.newEvents).toEqual([])
    expect(result.newPayouts).toEqual([])
    expect(result.bucketsByEvent).toEqual({})
  })

  test('accepts the first of an id repeated in the batch and reports the repeat', () => {
    const engine = createEngine([countingRule()])
    const result = engine.applyBatch(EMPTY_ROWS, NO_SKIPS([rated(E1, 'c1'), rated(E1, 'c2')]))

    expect(result.newEvents.map(({ id }) => id)).toEqual([E1])
    expect(result.duplicates).toEqual([E1])
    expect(result.newPayouts).toHaveLength(1)
  })

  test('pays an occasion once across events, crediting the first', () => {
    const engine = createEngine([countingRule()])
    const result = engine.applyBatch(
      EMPTY_ROWS,
      NO_SKIPS([rated(E1, 'c1'), rated(E2, 'c2'), rated(E3, 'c1')])
    )

    const occasions = result.newPayouts.map(({ occasion }) => occasion)

    expect(occasions).toEqual(['session:s1:card:c1', 'session:s1:card:c2'])
  })

  test('does not pay an occasion already paid in the rows', () => {
    const engine = createEngine([countingRule()])
    const rows = { events: [], payouts: [passedRow(E4, 'c1')] }
    const result = engine.applyBatch(rows, NO_SKIPS([rated(E1, 'c1')]))

    expect(result.newPayouts).toEqual([])
    expect(result.newEvents.map(({ id }) => id)).toEqual([E1])
  })

  test('carries skipped ids through untouched', () => {
    const engine = createEngine([countingRule()])
    const result = engine.applyBatch(EMPTY_ROWS, { events: [], skipped: [E3, E4] })

    expect(result.skipped).toEqual([E3, E4])
  })

  test('drops bad history rows instead of failing', () => {
    const engine = createEngine([countingRule()])
    const rows = { events: [null, { id: 'nope' }, rated(E1, 'c1')], payouts: [null, 'x'] }
    const result = engine.applyBatch(rows, NO_SKIPS([rated(E2, 'c2')]))

    expect(result.newPayouts.map(({ amount }) => amount)).toEqual([2])
  })

  test('returns the full history including the batch', () => {
    const engine = createEngine([countingRule()])
    const result = engine.applyBatch(EMPTY_ROWS, NO_SKIPS([rated(E1, 'c1')]))

    expect(result.history.eventsByBucket[BUCKET].map(({ id }) => id)).toEqual([E1])
    expect(result.history.payouts).toEqual(result.newPayouts)
  })
})
