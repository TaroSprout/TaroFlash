import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useQuerySpy, fetchOwnedItemsMock } = vi.hoisted(() => ({
  useQuerySpy: vi.fn((cfg) => cfg),
  fetchOwnedItemsMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useQuery: useQuerySpy }))

vi.mock('@/api/inventory/db', () => ({ fetchOwnedItems: fetchOwnedItemsMock }))

import { ownedItemsKey, useOwnedItemsQuery } from '@/api/inventory/queries/owned'

beforeEach(() => {
  useQuerySpy.mockClear()
  fetchOwnedItemsMock.mockClear()
})

describe('ownedItemsKey', () => {
  test('scopes the key to the member', () => {
    expect(ownedItemsKey('m1')).toEqual(['owned-items', 'm1'])
  })
})

describe('useOwnedItemsQuery', () => {
  test('keys off the member id', () => {
    const config = useOwnedItemsQuery(
      () => 'm1',
      () => false
    )
    expect(config.key()).toEqual(['owned-items', 'm1'])
  })

  test('keys with an empty id while signed out', () => {
    const config = useOwnedItemsQuery(
      () => undefined,
      () => false
    )
    expect(config.key()).toEqual(['owned-items', ''])
  })

  test('is enabled with a member id and not paused', () => {
    const config = useOwnedItemsQuery(
      () => 'm1',
      () => false
    )
    expect(config.enabled()).toBe(true)
  })

  test('is disabled while signed out', () => {
    const config = useOwnedItemsQuery(
      () => undefined,
      () => false
    )
    expect(config.enabled()).toBe(false)
  })

  test('is disabled while paused', () => {
    const config = useOwnedItemsQuery(
      () => 'm1',
      () => true
    )
    expect(config.enabled()).toBe(false)
  })

  test('query() fetches the owned items', () => {
    const config = useOwnedItemsQuery(
      () => 'm1',
      () => false
    )
    config.query()
    expect(fetchOwnedItemsMock).toHaveBeenCalledOnce()
  })
})
