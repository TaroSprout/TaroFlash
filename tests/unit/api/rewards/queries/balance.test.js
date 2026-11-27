import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useQuerySpy, fetchPaperclipBalanceMock } = vi.hoisted(() => ({
  useQuerySpy: vi.fn((cfg) => cfg),
  fetchPaperclipBalanceMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useQuery: useQuerySpy }))

vi.mock('@/api/rewards/db', () => ({ fetchPaperclipBalance: fetchPaperclipBalanceMock }))

import { paperclipBalanceKey, usePaperclipBalanceQuery } from '@/api/rewards/queries/balance'

beforeEach(() => {
  useQuerySpy.mockClear()
  fetchPaperclipBalanceMock.mockClear()
})

describe('paperclipBalanceKey', () => {
  test('scopes the key to the member', () => {
    expect(paperclipBalanceKey('m1')).toEqual(['paperclip-balance', 'm1'])
  })
})

describe('usePaperclipBalanceQuery', () => {
  test('keys off the member id', () => {
    const config = usePaperclipBalanceQuery(
      () => 'm1',
      () => false
    )
    expect(config.key()).toEqual(['paperclip-balance', 'm1'])
  })

  test('keys with an empty id while signed out', () => {
    const config = usePaperclipBalanceQuery(
      () => undefined,
      () => false
    )
    expect(config.key()).toEqual(['paperclip-balance', ''])
  })

  test('is enabled with a member id and not paused', () => {
    const config = usePaperclipBalanceQuery(
      () => 'm1',
      () => false
    )
    expect(config.enabled()).toBe(true)
  })

  test('is disabled while signed out', () => {
    const config = usePaperclipBalanceQuery(
      () => undefined,
      () => false
    )
    expect(config.enabled()).toBe(false)
  })

  test('is disabled while paused', () => {
    const config = usePaperclipBalanceQuery(
      () => 'm1',
      () => true
    )
    expect(config.enabled()).toBe(false)
  })

  test('query() fetches the balance', () => {
    const config = usePaperclipBalanceQuery(
      () => 'm1',
      () => false
    )
    config.query()
    expect(fetchPaperclipBalanceMock).toHaveBeenCalledOnce()
  })
})
