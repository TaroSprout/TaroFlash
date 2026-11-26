import { describe, expect, test } from 'vite-plus/test'
import {
  bucketView,
  EMPTY_SNAPSHOT,
  isLoaded,
  predict,
  shownState,
  unsentEvents,
  withBucket,
  withConfirmed,
  withReported
} from '@/stores/rewards/ledger'
import { E1, E2, E3, ev, passedRow, rated } from '../../shared/rewards/fixtures.js'

const S1 = 'session:s1'
const NO_ROWS = { events: [], payouts: [] }

function loaded(rows = NO_ROWS, bucket = S1) {
  return withBucket(EMPTY_SNAPSHOT, bucket, rows)
}

function reported(snapshot, raw) {
  const event = ev(raw)
  const payouts = predict(snapshot, event)

  return withReported(snapshot, event, payouts ?? [])
}

describe('withBucket and isLoaded', () => {
  test('marks only the loaded bucket', () => {
    const snapshot = loaded()

    expect(isLoaded(snapshot, S1)).toBe(true)
    expect(isLoaded(snapshot, 'session:s2')).toBe(false)
  })

  test('does not mutate the snapshot it was given', () => {
    loaded()

    expect(isLoaded(EMPTY_SNAPSHOT, S1)).toBe(false)
  })
})

describe('withBucket adopting rows that hold a predicted event', () => {
  const HELD = { events: [rated(E1, 'c1')], payouts: [passedRow(E1, 'c1')] }

  test('drops the event from the unsent list and its predictions', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const next = withBucket(snapshot, 'session:other', HELD)

    expect(unsentEvents(next)).toEqual([])
    expect(shownState(next, { balance: 4, remainder: 900 })).toEqual({ balance: 4, remainder: 900 })
  })

  test('lists the event and its payout once, as confirmed', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const view = bucketView(withBucket(snapshot, 'session:other', HELD), S1)

    expect(view.events.map(({ id }) => id)).toEqual([E1])
    expect(view.payouts).toEqual([{ ...passedRow(E1, 'c1'), confirmed: true }])
  })

  test('keeps other predicted events', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withBucket(snapshot, 'session:other', HELD)

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E2])
    expect(bucketView(next, S1).payouts).toEqual([
      { ...passedRow(E1, 'c1'), confirmed: true },
      { ...passedRow(E2, 'c2'), confirmed: false }
    ])
  })
})

describe('predict', () => {
  test('predicts the payouts a new event earns once its bucket is loaded', () => {
    const payouts = predict(loaded(), ev(rated(E1, 'c1')))

    expect(payouts).toEqual([passedRow(E1, 'c1')])
  })

  test('predicts nothing when the event bucket is not loaded', () => {
    expect(predict(EMPTY_SNAPSHOT, ev(rated(E1, 'c1')))).toEqual([])
  })

  test('ignores a re-report of an event already confirmed', () => {
    const snapshot = loaded({ events: [rated(E1, 'c1')], payouts: [passedRow(E1, 'c1')] })

    expect(predict(snapshot, ev(rated(E1, 'c1')))).toBeUndefined()
  })

  test('ignores a re-report of an event already predicted', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    expect(predict(snapshot, ev(rated(E1, 'c1')))).toBeUndefined()
  })

  test('does not predict an occasion a predicted event already earned', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    expect(predict(snapshot, ev(rated(E2, 'c1')))).toEqual([])
  })
})

describe('unsentEvents', () => {
  test('lists reported events in the order they were reported', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E2, 'c2'))
    snapshot = reported(snapshot, rated(E1, 'c1'))

    expect(unsentEvents(snapshot).map(({ id }) => id)).toEqual([E2, E1])
  })

  test('is empty when nothing was reported', () => {
    expect(unsentEvents(loaded())).toEqual([])
  })
})

describe('withConfirmed', () => {
  function response(events) {
    return { state: { balance: 0, remainder: 0 }, events }
  }

  test('a recorded outcome moves the event and its server payouts into confirmed', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({
        [E1]: { outcome: 'recorded', payouts: [{ ...passedRow(E1, 'c1'), amount: 300 }] }
      })
    )
    const view = bucketView(next, S1)

    expect(unsentEvents(next)).toEqual([])
    expect(view.events.map(({ id }) => id)).toEqual([E1])
    expect(view.payouts).toEqual([{ ...passedRow(E1, 'c1'), amount: 300, confirmed: true }])
  })

  test('a skipped outcome drops the event and its predictions without confirming it', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({ [E1]: { outcome: 'skipped', payouts: [] } })
    )

    expect(unsentEvents(next)).toEqual([])
    expect(bucketView(next, S1)).toEqual({ events: [], payouts: [] })
    expect(shownState(next, { balance: 0, remainder: 0 })).toEqual({ balance: 0, remainder: 0 })
  })

  test('a duplicate outcome removes only that event predictions and keeps the others', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot).slice(0, 1),
      response({ [E1]: { outcome: 'duplicate', payouts: [passedRow(E1, 'c1')] } })
    )

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E2])
    expect(bucketView(next, S1).payouts).toEqual([
      { ...passedRow(E1, 'c1'), confirmed: true },
      { ...passedRow(E2, 'c2'), confirmed: false }
    ])
  })

  test('a sent event the response does not mention stays pending with its predicted payouts', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const next = withConfirmed(snapshot, unsentEvents(snapshot), response({}))

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E1])
    expect(bucketView(next, S1)).toEqual(bucketView(snapshot, S1))
    expect(bucketView(next, S1).payouts).toEqual([{ ...passedRow(E1, 'c1'), confirmed: false }])
  })

  test('an omitted event stays pending while a mentioned one settles normally', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({ [E2]: { outcome: 'recorded', payouts: [passedRow(E2, 'c2')] } })
    )
    const view = bucketView(next, S1)

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E1])
    expect(view.payouts).toEqual([
      { ...passedRow(E2, 'c2'), confirmed: true },
      { ...passedRow(E1, 'c1'), confirmed: false }
    ])
  })

  test('an event not among those sent stays predicted while a sent one settles', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot).slice(0, 1),
      response({ [E1]: { outcome: 'skipped', payouts: [] } })
    )

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E2])
  })

  test('an outcome for an event no longer predicted changes nothing', () => {
    const snapshot = loaded()

    const next = withConfirmed(
      snapshot,
      [ev(rated(E3, 'c3'))],
      response({ [E3]: { outcome: 'recorded', payouts: [passedRow(E3, 'c3')] } })
    )

    expect(next).toBe(snapshot)
  })
})

describe('shownState', () => {
  test('is undefined until the confirmed state is known', () => {
    expect(shownState(reported(loaded(), rated(E1, 'c1')), undefined)).toBeUndefined()
  })

  test('is the confirmed state when nothing is predicted', () => {
    expect(shownState(loaded(), { balance: 4, remainder: 250 })).toEqual({
      balance: 4,
      remainder: 250
    })
  })

  test('adds predicted payouts to the confirmed state, carrying across a paperclip', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    expect(shownState(snapshot, { balance: 4, remainder: 900 })).toEqual({
      balance: 5,
      remainder: 100
    })
  })
})

describe('bucketView', () => {
  test('is undefined for a bucket that is not loaded', () => {
    expect(bucketView(loaded(), 'session:s2')).toBeUndefined()
  })

  test('tags confirmed payouts confirmed and predicted ones predicted', () => {
    const snapshot = reported(
      loaded({ events: [rated(E1, 'c1')], payouts: [passedRow(E1, 'c1')] }),
      rated(E2, 'c2')
    )

    const view = bucketView(snapshot, S1)

    expect(view.events.map(({ id }) => id)).toEqual([E1, E2])
    expect(view.payouts).toEqual([
      { ...passedRow(E1, 'c1'), confirmed: true },
      { ...passedRow(E2, 'c2'), confirmed: false }
    ])
  })

  test('holds only that bucket events and payouts', () => {
    const snapshot = withBucket(
      loaded({ events: [rated(E1, 'c1')], payouts: [passedRow(E1, 'c1')] }),
      'session:s2',
      { events: [rated(E2, 'c2', 's2')], payouts: [passedRow(E2, 'c2', 's2')] }
    )

    const view = bucketView(snapshot, 'session:s2')

    expect(view.events.map(({ id }) => id)).toEqual([E2])
    expect(view.payouts).toHaveLength(1)
  })

  test('counts an event once when two loaded buckets overlap', () => {
    const rows = { events: [rated(E1, 'c1')], payouts: [passedRow(E1, 'c1')] }
    const snapshot = withBucket(loaded(rows), 'session:other', rows)

    expect(bucketView(snapshot, S1).events).toHaveLength(1)
  })
})
