import { describe, expect, test } from 'vite-plus/test'
import {
  buildConfirmResponse,
  MEMBER_INACTIVE,
  parseConfirmResponse
} from '@shared/rewards/contract/response.ts'
import { E1, E2, E3, landedRow, passedRow } from '../fixtures.js'

const COMMIT = {
  balance: 5000,
  remainder: 250,
  events: { [E1]: { outcome: 'recorded', payouts: [landedRow(E1)] } }
}

describe('MEMBER_INACTIVE', () => {
  test('is the RW001 error code', () => {
    expect(MEMBER_INACTIVE).toBe('RW001')
  })
})

describe('buildConfirmResponse', () => {
  test('exposes balance and remainder as state', () => {
    expect(buildConfirmResponse(COMMIT, []).state).toEqual({ balance: 5000, remainder: 250 })
  })

  test('passes committed outcomes through', () => {
    expect(buildConfirmResponse(COMMIT, []).events).toEqual(COMMIT.events)
  })

  test('adds a skipped outcome with no payouts for each skipped id', () => {
    const { events } = buildConfirmResponse(COMMIT, [E2, E3])

    expect(events[E2]).toEqual({ outcome: 'skipped', payouts: [] })
    expect(events[E3]).toEqual({ outcome: 'skipped', payouts: [] })
    expect(events[E1]).toEqual(COMMIT.events[E1])
  })

  test('lets a committed outcome win over a skipped one on the same id', () => {
    const { events } = buildConfirmResponse(COMMIT, [E1])

    expect(events[E1]).toEqual(COMMIT.events[E1])
  })

  test('carries a duplicate outcome as committed', () => {
    const commit = { ...COMMIT, events: { [E1]: { outcome: 'duplicate', payouts: [] } } }

    expect(buildConfirmResponse(commit, []).events[E1].outcome).toBe('duplicate')
  })

  test('does not leak extra commit fields into the state', () => {
    expect(Object.keys(buildConfirmResponse(COMMIT, []))).toEqual(['state', 'events'])
  })
})

describe('parseConfirmResponse', () => {
  const STATE = { balance: 3, remainder: 40 }

  function reply(overrides = {}) {
    return {
      state: STATE,
      events: { [E1]: { outcome: 'recorded', payouts: [landedRow(E1)] } },
      ...overrides
    }
  }

  test('accepts a valid reply', () => {
    expect(parseConfirmResponse(reply(), [E1])).toEqual(reply())
  })

  test('accepts a reply with no event outcomes when nothing was sent', () => {
    expect(parseConfirmResponse(reply({ events: {} }), [])).toEqual({ state: STATE, events: {} })
  })

  test('accepts empty sent ids against a reply holding outcomes', () => {
    expect(parseConfirmResponse(reply(), [])).toEqual(reply())
  })

  test('accepts a reply carrying ids that were not sent', () => {
    const events = {
      [E1]: { outcome: 'recorded', payouts: [landedRow(E1)] },
      [E2]: { outcome: 'skipped', payouts: [] }
    }

    expect(parseConfirmResponse(reply({ events }), [E1])).toEqual(reply({ events }))
  })

  test('returns null when a sent id has no outcome', () => {
    expect(parseConfirmResponse(reply(), [E1, E2])).toBeNull()
  })

  test('returns null when the reply has no outcomes for a sent id', () => {
    expect(parseConfirmResponse(reply({ events: {} }), [E1])).toBeNull()
  })

  test.each(['recorded', 'duplicate', 'skipped'])('accepts the %s outcome', (outcome) => {
    const events = { [E1]: { outcome, payouts: [] } }

    expect(parseConfirmResponse(reply({ events }), [E1]).events[E1].outcome).toBe(outcome)
  })

  test.each([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['a missing state', { events: {} }],
    ['a null state', reply({ state: null })],
    ['a non-object state', reply({ state: 1 })],
    ['a missing balance', reply({ state: { remainder: 0 } })],
    ['a missing remainder', reply({ state: { balance: 0 } })],
    ['a string balance', reply({ state: { balance: '1', remainder: 0 } })],
    ['a NaN balance', reply({ state: { balance: NaN, remainder: 0 } })],
    ['an infinite remainder', reply({ state: { balance: 0, remainder: Infinity } })],
    ['missing events', { state: STATE }],
    ['events as an array', reply({ events: [] })],
    ['events as a string', reply({ events: 'x' })],
    ['an unknown outcome', reply({ events: { [E1]: { outcome: 'bogus', payouts: [] } } })],
    ['a non-object outcome', reply({ events: { [E1]: 'recorded' } })],
    [
      'payouts that are not an array',
      reply({ events: { [E1]: { outcome: 'recorded', payouts: {} } } })
    ],
    [
      'a payout row lacking before',
      reply({ events: { [E1]: { outcome: 'recorded', payouts: [passedRow(E1)] } } })
    ],
    ['missing payouts', reply({ events: { [E1]: { outcome: 'recorded' } } })],
    [
      'a bad payout row among good ones',
      reply({
        events: { [E1]: { outcome: 'recorded', payouts: [landedRow(E1), { event_id: E1 }] } }
      })
    ],
    [
      'a bad outcome among good ones',
      reply({
        events: {
          [E2]: { outcome: 'skipped', payouts: [] },
          [E1]: { outcome: 'recorded', payouts: 'x' }
        }
      })
    ]
  ])('returns null for %s', (_label, raw) => {
    expect(parseConfirmResponse(raw, [])).toBeNull()
  })
})
