import { describe, expect, test } from 'vite-plus/test'
import { createEngine } from '@shared/rewards/engine/create.ts'
import { key } from '@shared/rewards/keys/reward-keys.ts'
import { E1, E2, E3, E4, ev, landedRow, rated } from '../fixtures.js'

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
  const bucketOf = typeof bucket === 'function' ? bucket : () => bucket

  return {
    key: 'study.card_passed',
    triggers: ['card.rated'],
    inputs: ['card.rated'],
    bucket: bucketOf,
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
    const rows = { events: [], payouts: [landedRow(E4, 'c1')] }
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

  test('counts an event repeated across overlapping bucket rows once', () => {
    const engine = createEngine([countingRule()])
    const rows = { events: [rated(E1, 'c1'), rated(E1, 'c1')], payouts: [] }
    const result = engine.applyBatch(rows, NO_SKIPS([rated(E2, 'c2')]))

    expect(result.newPayouts.map(({ amount }) => amount)).toEqual([2])
  })

  test('keeps the first copy of a repeated event id in the rows', () => {
    const engine = createEngine([countingRule()])
    const rows = { events: [rated(E1, 'c1'), rated(E1, 'c9')], payouts: [] }
    const result = engine.applyBatch(rows, NO_SKIPS([rated(E2, 'c2')]))

    expect(engine.readBucket(rows, BUCKET).events.map(({ payload }) => payload.card_id)).toEqual([
      'c1'
    ])
  })

  test('returns the full history including the batch', () => {
    const engine = createEngine([countingRule()])
    const result = engine.applyBatch(EMPTY_ROWS, NO_SKIPS([rated(E1, 'c1')]))

    expect(result.history.eventsByBucket[BUCKET].map(({ id }) => id)).toEqual([E1])
    expect(result.history.payouts).toEqual(result.newPayouts)
  })
})

describe('createEngine().readBucket', () => {
  const bucketRule = () => stubRule((payload) => `session:${payload.session_id}`)

  test('returns only that bucket events and the payouts they earned', () => {
    const engine = createEngine([bucketRule()])
    const rows = {
      events: [rated(E1, 'c1', 's1'), rated(E2, 'c2', 's2')],
      payouts: [landedRow(E1, 'c1', 's1'), landedRow(E2, 'c2', 's2')]
    }

    const contents = engine.readBucket(rows, 'session:s1')

    expect(contents.events.map(({ id }) => id)).toEqual([E1])
    expect(contents.payouts).toEqual([landedRow(E1, 'c1', 's1')])
  })

  test('keeps the before of each payout it returns', () => {
    const engine = createEngine([bucketRule()])
    const rows = {
      events: [rated(E1, 'c1', 's1')],
      payouts: [landedRow(E1, 'c1', 's1', 4900)]
    }

    expect(engine.readBucket(rows, 'session:s1').payouts).toEqual([landedRow(E1, 'c1', 's1', 4900)])
  })

  test('returns one payout when a rule key and occasion repeat, the first winning', () => {
    const engine = createEngine([bucketRule()])
    const rows = {
      events: [rated(E1, 'c1', 's1'), rated(E2, 'c1', 's1')],
      payouts: [landedRow(E1, 'c1', 's1'), { ...landedRow(E2, 'c1', 's1'), amount: 50 }]
    }

    expect(engine.readBucket(rows, 'session:s1').payouts).toEqual([landedRow(E1, 'c1', 's1')])
  })

  test('is empty for a bucket with no events', () => {
    const engine = createEngine([bucketRule()])

    expect(engine.readBucket(EMPTY_ROWS, 'session:s1')).toEqual({ events: [], payouts: [] })
  })
})
