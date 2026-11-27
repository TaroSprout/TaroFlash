import { describe, expect, test } from 'vite-plus/test'
import {
  bucketView,
  confirmedUnshown,
  earnedRewards,
  EMPTY_SNAPSHOT,
  eventBucketView,
  isLoaded,
  predict,
  shownState,
  unsentEvents,
  withBucket,
  withConfirmed,
  withReported,
  withUnshown
} from '@/stores/rewards/ledger'
import { E1, E2, E3, E4, ev, landedRow, passedRow, rated } from '../../shared/rewards/fixtures.js'

const S1 = 'session:s1'
const NO_ROWS = { events: [], payouts: [] }

function loaded(rows = NO_ROWS, bucket = S1) {
  return withBucket(EMPTY_SNAPSHOT, bucket, rows)
}

const BASE = { balance: 0, remainder: 0 }

function reported(snapshot, raw, base = BASE) {
  const event = ev(raw)
  const payouts = predict(snapshot, event, shownState(snapshot, base))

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
  const HELD = { events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1')] }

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
    expect(view.payouts).toEqual([{ ...landedRow(E1, 'c1'), confirmed: true }])
  })

  test('keeps other predicted events', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withBucket(snapshot, 'session:other', HELD)

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E2])
    expect(bucketView(next, S1).payouts).toEqual([
      { ...landedRow(E1, 'c1'), confirmed: true },
      { ...landedRow(E2, 'c2', 's1', 200), confirmed: false }
    ])
  })
})

describe('predict', () => {
  test('predicts the payouts a new event earns once its bucket is loaded', () => {
    const payouts = predict(loaded(), ev(rated(E1, 'c1')), BASE)

    expect(payouts).toEqual([landedRow(E1, 'c1')])
  })

  test('lands the payout at the shown balance', () => {
    const payouts = predict(loaded(), ev(rated(E1, 'c1')), { balance: 4, remainder: 900 })

    expect(payouts).toEqual([landedRow(E1, 'c1', 's1', 4900)])
  })

  test('steps before by each earlier payout amount when one event pays several unpaid passes', () => {
    const snapshot = loaded({
      events: [rated(E1, 'c1'), rated(E2, 'c2')],
      payouts: []
    })

    const payouts = predict(snapshot, ev(rated(E3, 'c3')), { balance: 4, remainder: 600 })

    expect(payouts.map(({ occasion }) => occasion)).toEqual([
      'session:s1:card:c1',
      'session:s1:card:c2',
      'session:s1:card:c3'
    ])
    expect(payouts.map(({ before }) => before)).toEqual([4600, 4800, 5000])
  })

  test('predicts nothing when the event bucket is not loaded', () => {
    expect(predict(EMPTY_SNAPSHOT, ev(rated(E1, 'c1')), BASE)).toEqual([])
  })

  test('ignores a re-report of an event already confirmed', () => {
    const snapshot = loaded({ events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1')] })

    expect(predict(snapshot, ev(rated(E1, 'c1')), BASE)).toBeUndefined()
  })

  test('ignores a re-report of an event already predicted', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    expect(predict(snapshot, ev(rated(E1, 'c1')), BASE)).toBeUndefined()
  })

  test('does not predict an occasion a predicted event already earned', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    expect(predict(snapshot, ev(rated(E2, 'c1')), BASE)).toEqual([])
  })
})

describe('withBucket loading a payout a predicted event already holds from another event', () => {
  const CONFIRMED = { events: [rated(E2, 'c1')], payouts: [landedRow(E2, 'c1')] }

  test('counts the payout once, as confirmed, and keeps both events', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const view = bucketView(withBucket(snapshot, 'session:other', CONFIRMED), S1)

    expect(view.payouts).toEqual([{ ...landedRow(E2, 'c1'), confirmed: true }])
    expect(view.totals).toEqual(bucketView(loaded(CONFIRMED), S1).totals)
    expect(view.events.map(({ id }) => id)).toEqual([E2, E1])
  })

  test('shows the paperclips once and agrees with the bucket totals', () => {
    const snapshot = withBucket(reported(loaded(), rated(E1, 'c1')), 'session:other', CONFIRMED)

    const shown = shownState(snapshot, { balance: 4, remainder: 900 })

    expect(shown).toEqual({ balance: 4, remainder: 900 })
    expect(bucketView(snapshot, S1).totals['study.card_passed'].amount).toBe(200)
  })

  test('keeps the predicted event unsent', () => {
    const snapshot = withBucket(reported(loaded(), rated(E1, 'c1')), 'session:other', CONFIRMED)

    expect(unsentEvents(snapshot).map(({ id }) => id)).toEqual([E1])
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
        [E1]: { outcome: 'recorded', payouts: [{ ...landedRow(E1, 'c1'), amount: 300 }] }
      })
    )
    const view = bucketView(next, S1)

    expect(unsentEvents(next)).toEqual([])
    expect(view.events.map(({ id }) => id)).toEqual([E1])
    expect(view.payouts).toEqual([{ ...landedRow(E1, 'c1'), amount: 300, confirmed: true }])
  })

  test('a skipped outcome drops the event and its predictions without confirming it', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({ [E1]: { outcome: 'skipped', payouts: [] } })
    )

    expect(unsentEvents(next)).toEqual([])
    expect(bucketView(next, S1)).toEqual({ events: [], payouts: [], totals: {} })
    expect(shownState(next, { balance: 0, remainder: 0 })).toEqual({ balance: 0, remainder: 0 })
  })

  test('a duplicate outcome removes only that event predictions and keeps the others', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot).slice(0, 1),
      response({ [E1]: { outcome: 'duplicate', payouts: [landedRow(E1, 'c1')] } })
    )

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E2])
    expect(bucketView(next, S1).payouts).toEqual([
      { ...landedRow(E1, 'c1'), confirmed: true },
      { ...landedRow(E2, 'c2', 's1', 200), confirmed: false }
    ])
  })

  test('a sent event the response does not mention stays pending with its predicted payouts', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'))

    const next = withConfirmed(snapshot, unsentEvents(snapshot), response({}))

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E1])
    expect(bucketView(next, S1)).toEqual(bucketView(snapshot, S1))
    expect(bucketView(next, S1).payouts).toEqual([{ ...landedRow(E1, 'c1'), confirmed: false }])
  })

  test('an omitted event stays pending while a mentioned one settles normally', () => {
    let snapshot = loaded()
    snapshot = reported(snapshot, rated(E1, 'c1'))
    snapshot = reported(snapshot, rated(E2, 'c2'))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({ [E2]: { outcome: 'recorded', payouts: [landedRow(E2, 'c2')] } })
    )
    const view = bucketView(next, S1)

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E1])
    expect(view.payouts).toEqual([
      { ...landedRow(E2, 'c2'), confirmed: true },
      { ...landedRow(E1, 'c1'), confirmed: false }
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
      response({ [E3]: { outcome: 'recorded', payouts: [landedRow(E3, 'c3')] } })
    )

    expect(next).toBe(snapshot)
  })
})

describe('withConfirmed when a confirmation pays a key another unsent event predicted', () => {
  const PAID = landedRow(E4, 'c1')

  function overlapping() {
    let snapshot = reported(EMPTY_SNAPSHOT, rated(E4, 'c1'))
    snapshot = withBucket(snapshot, S1, {
      events: [rated(E1, 'c1'), rated(E2, 'c2')],
      payouts: []
    })

    return reported(snapshot, rated(E3, 'c3'))
  }

  function confirmedA(snapshot) {
    const sent = unsentEvents(snapshot).slice(0, 1)
    const response = {
      state: { balance: 0, remainder: 0 },
      events: { [E4]: { outcome: 'recorded', payouts: [PAID] } }
    }

    return withConfirmed(snapshot, sent, response)
  }

  test('keeps the other event pending so it is still sent', () => {
    const next = confirmedA(overlapping())

    expect(unsentEvents(next).map(({ id }) => id)).toEqual([E3])
  })

  test('counts the paid key once in the shown state, keeping the other predicted payouts', () => {
    const before = overlapping()
    const next = confirmedA(before)

    expect(shownState(before, BASE)).toEqual({ balance: 0, remainder: 600 })
    expect(shownState(next, BASE)).toEqual({ balance: 0, remainder: 400 })
  })

  test('lists the paid key once, as confirmed, with the other predicted payouts after it', () => {
    const view = bucketView(confirmedA(overlapping()), S1)
    const occasions = view.payouts.map(({ occasion, confirmed }) => [occasion, confirmed])

    expect(occasions).toEqual([
      ['session:s1:card:c1', true],
      ['session:s1:card:c2', false],
      ['session:s1:card:c3', false]
    ])
    expect(view.payouts[0].event_id).toBe(E4)
    expect(view.totals['study.card_passed'].amount).toBe(600)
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
    const snapshot = reported(loaded(), rated(E1, 'c1'), { balance: 4, remainder: 900 })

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
      loaded({ events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1')] }),
      rated(E2, 'c2')
    )

    const view = bucketView(snapshot, S1)

    expect(view.events.map(({ id }) => id)).toEqual([E1, E2])
    expect(view.payouts).toEqual([
      { ...landedRow(E1, 'c1'), confirmed: true },
      { ...landedRow(E2, 'c2'), confirmed: false }
    ])
  })

  test('holds only that bucket events and payouts', () => {
    const snapshot = withBucket(
      loaded({ events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1')] }),
      'session:s2',
      { events: [rated(E2, 'c2', 's2')], payouts: [landedRow(E2, 'c2', 's2')] }
    )

    const view = bucketView(snapshot, 'session:s2')

    expect(view.events.map(({ id }) => id)).toEqual([E2])
    expect(view.payouts).toHaveLength(1)
  })

  test('exposes per-rule totals from the confirmed and predicted payouts', () => {
    const snapshot = reported(
      loaded({ events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1', 's1', 4900)] }),
      rated(E2, 'c2'),
      { balance: 5, remainder: 100 }
    )

    expect(bucketView(snapshot, S1).totals).toEqual({
      'study.card_passed': { amount: 400, clips: 1 }
    })
  })

  test('counts an event once when two loaded buckets overlap', () => {
    const rows = { events: [rated(E1, 'c1')], payouts: [landedRow(E1, 'c1')] }
    const snapshot = withBucket(loaded(rows), 'session:other', rows)

    expect(bucketView(snapshot, S1).events).toHaveLength(1)
  })
})

describe('eventBucketView', () => {
  test('reads the bucket an event type and its fields name', () => {
    const snapshot = loaded({
      events: [rated(E1, 'c1')],
      payouts: [landedRow(E1, 'c1', 's1', 4900)]
    })

    expect(eventBucketView(snapshot, 'card.rated', { session_id: 's1' })).toEqual(
      bucketView(snapshot, S1)
    )
    expect(eventBucketView(snapshot, 'session.finished', { session_id: 's1' }).totals).toEqual({
      'study.card_passed': { amount: 200, clips: 1 }
    })
  })

  test('is undefined for a session bucket that is not loaded', () => {
    expect(eventBucketView(loaded(), 'card.rated', { session_id: 's9' })).toBeUndefined()
  })

  test('keeps the same totals once predictions are confirmed with the server before', () => {
    const snapshot = reported(loaded(), rated(E1, 'c1'), { balance: 4, remainder: 900 })
    const before = eventBucketView(snapshot, 'card.rated', { session_id: 's1' }).totals
    const next = withConfirmed(snapshot, unsentEvents(snapshot), {
      state: { balance: 5, remainder: 100 },
      events: { [E1]: { outcome: 'recorded', payouts: [landedRow(E1, 'c1', 's1', 4900)] } }
    })

    const view = eventBucketView(next, 'card.rated', { session_id: 's1' })

    expect(view.totals).toEqual(before)
    expect(unsentEvents(next)).toEqual([])
    expect(view.payouts).toEqual([{ ...landedRow(E1, 'c1', 's1', 4900), confirmed: true }])
  })
})

describe('earnedRewards', () => {
  const event = ev(rated(E1, 'c1'))

  test('keeps only payouts that cross a whole paperclip', () => {
    const earned = earnedRewards(event, [
      landedRow(E1, 'c1', 's1', 4900),
      landedRow(E1, 'c2', 's1', 4100)
    ])

    expect(earned).toHaveLength(1)
    expect(earned[0].occasion).toBe('session:s1:card:c1')
  })

  test('is empty when no payout crosses a paperclip', () => {
    expect(earnedRewards(event, [landedRow(E1, 'c1', 's1', 4100)])).toEqual([])
  })

  test('shapes each reward as event, rule key, occasion, amount, before, and clips', () => {
    expect(earnedRewards(event, [landedRow(E1, 'c1', 's1', 4900)])).toEqual([
      {
        event,
        rule_key: 'study.card_passed',
        occasion: 'session:s1:card:c1',
        amount: 200,
        before: 4900,
        clips: 1
      }
    ])
  })
})

describe('unshown events', () => {
  function response(events) {
    return { state: { balance: 0, remainder: 0 }, events }
  }

  function outcomeFor(id, card, outcome = 'recorded') {
    return { outcome, payouts: [landedRow(id, card, 's1', 4900)] }
  }

  function withTwoUnshownAndOnePredicted() {
    let snapshot = loaded()
    snapshot = withUnshown(snapshot, ev(rated(E1, 'c1')))
    snapshot = reported(snapshot, rated(E2, 'c2'))
    return withUnshown(snapshot, ev(rated(E3, 'c3')))
  }

  test('withUnshown adds the event and remembers its id', () => {
    const snapshot = withUnshown(loaded(), ev(rated(E1, 'c1')))

    expect(snapshot.unshown.has(E1)).toBe(true)
    expect(unsentEvents(snapshot).map(({ id }) => id)).toEqual([E1])
  })

  test('withUnshown does not add the id of a duplicate event', () => {
    const predicted = reported(loaded(), rated(E1, 'c1'))
    const confirmed = loaded({ events: [rated(E2, 'c2')], payouts: [landedRow(E2, 'c2')] })

    const again = withUnshown(predicted, ev(rated(E1, 'c1')))
    const known = withUnshown(confirmed, ev(rated(E2, 'c2')))

    expect(again).toBe(predicted)
    expect(again.unshown.size).toBe(0)
    expect(known).toBe(confirmed)
    expect(known.unshown.size).toBe(0)
  })

  test('confirmedUnshown returns only events both unshown and with an outcome', () => {
    const snapshot = withTwoUnshownAndOnePredicted()

    const result = confirmedUnshown(
      snapshot,
      unsentEvents(snapshot),
      response({ [E1]: outcomeFor(E1, 'c1'), [E2]: outcomeFor(E2, 'c2') })
    )

    expect(result.map(({ event }) => event.id)).toEqual([E1])
    expect(result[0].payouts).toEqual([landedRow(E1, 'c1', 's1', 4900)])
  })

  test('confirmedUnshown ignores an unshown event that was not among those sent', () => {
    const snapshot = withTwoUnshownAndOnePredicted()
    const [first] = unsentEvents(snapshot)

    const result = confirmedUnshown(
      snapshot,
      [first],
      response({ [E1]: outcomeFor(E1, 'c1'), [E3]: outcomeFor(E3, 'c3') })
    )

    expect(result.map(({ event }) => event.id)).toEqual([E1])
  })

  test('withConfirmed prunes the unshown id of an event it settled, keeping the others', () => {
    const snapshot = withTwoUnshownAndOnePredicted()

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({ [E1]: outcomeFor(E1, 'c1'), [E2]: outcomeFor(E2, 'c2') })
    )

    expect([...next.unshown]).toEqual([E3])
  })

  test('withConfirmed prunes the unshown id of a skipped event', () => {
    const snapshot = withUnshown(loaded(), ev(rated(E1, 'c1')))

    const next = withConfirmed(
      snapshot,
      unsentEvents(snapshot),
      response({ [E1]: { outcome: 'skipped', payouts: [] } })
    )

    expect(next.unshown.size).toBe(0)
  })

  test('withBucket prunes the unshown id of an event the loaded rows already record', () => {
    const snapshot = withUnshown(loaded(), ev(rated(E1, 'c1')))
    const held = withUnshown(snapshot, ev(rated(E2, 'c2')))

    const next = withBucket(held, 'session:other', {
      events: [rated(E1, 'c1')],
      payouts: [landedRow(E1, 'c1')]
    })

    expect([...next.unshown]).toEqual([E2])
  })

  test('withConfirmed returns the same snapshot when nothing changes', () => {
    const snapshot = withTwoUnshownAndOnePredicted()

    expect(withConfirmed(snapshot, unsentEvents(snapshot), response({}))).toBe(snapshot)
  })
})
