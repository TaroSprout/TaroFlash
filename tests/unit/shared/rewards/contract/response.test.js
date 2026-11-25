import { describe, expect, test } from 'vite-plus/test'
import { buildConfirmResponse, MEMBER_INACTIVE } from '@shared/rewards/contract/response.ts'
import { E1, E2, E3, passedRow } from '../fixtures.js'

const COMMIT = {
  balance: 5000,
  remainder: 250,
  events: { [E1]: { outcome: 'recorded', payouts: [passedRow(E1)] } }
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
