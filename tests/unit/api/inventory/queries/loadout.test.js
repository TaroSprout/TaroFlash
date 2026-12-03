import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useQuerySpy, fetchLoadoutMock } = vi.hoisted(() => ({
  useQuerySpy: vi.fn((cfg) => cfg),
  fetchLoadoutMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useQuery: useQuerySpy }))

vi.mock('@/api/inventory/db', () => ({ fetchLoadout: fetchLoadoutMock }))

import { loadoutKey, useLoadoutQuery } from '@/api/inventory/queries/loadout'

beforeEach(() => {
  useQuerySpy.mockClear()
  fetchLoadoutMock.mockClear()
})

describe('loadoutKey', () => {
  test('scopes the key to the member', () => {
    expect(loadoutKey('m1')).toEqual(['loadout', 'm1'])
  })
})

describe('useLoadoutQuery', () => {
  test('keys off the member id', () => {
    const config = useLoadoutQuery(
      () => 'm1',
      () => false
    )
    expect(config.key()).toEqual(['loadout', 'm1'])
  })

  test('keys with an empty id while signed out', () => {
    const config = useLoadoutQuery(
      () => undefined,
      () => false
    )
    expect(config.key()).toEqual(['loadout', ''])
  })

  test('is enabled with a member id and not paused', () => {
    const config = useLoadoutQuery(
      () => 'm1',
      () => false
    )
    expect(config.enabled()).toBe(true)
  })

  test('is disabled while signed out', () => {
    const config = useLoadoutQuery(
      () => undefined,
      () => false
    )
    expect(config.enabled()).toBe(false)
  })

  test('is disabled while paused', () => {
    const config = useLoadoutQuery(
      () => 'm1',
      () => true
    )
    expect(config.enabled()).toBe(false)
  })

  test('query() fetches the loadout', () => {
    const config = useLoadoutQuery(
      () => 'm1',
      () => false
    )
    config.query()
    expect(fetchLoadoutMock).toHaveBeenCalledOnce()
  })
})
