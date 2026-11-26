import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useQuerySpy, fetchRewardStateMock } = vi.hoisted(() => ({
  useQuerySpy: vi.fn((cfg) => cfg),
  fetchRewardStateMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useQuery: useQuerySpy }))
vi.mock('@/api/rewards/db', () => ({ fetchRewardState: fetchRewardStateMock }))

import { rewardStateKey, useRewardStateQuery } from '@/api/rewards/queries/state'

beforeEach(() => {
  useQuerySpy.mockClear()
  fetchRewardStateMock.mockClear()
})

describe('useRewardStateQuery', () => {
  test('keys off the member id', () => {
    const config = useRewardStateQuery(
      () => 'm1',
      () => false
    )

    expect(config.key()).toEqual(rewardStateKey('m1'))
    expect(config.key()).toEqual(['reward-state', 'm1'])
  })

  test('keys with an empty string while signed out', () => {
    const config = useRewardStateQuery(
      () => undefined,
      () => false
    )

    expect(config.key()).toEqual(['reward-state', ''])
  })

  test('is disabled while signed out', () => {
    const config = useRewardStateQuery(
      () => undefined,
      () => false
    )

    expect(config.enabled()).toBe(false)
  })

  test('is enabled for a member when not paused', () => {
    const config = useRewardStateQuery(
      () => 'm1',
      () => false
    )

    expect(config.enabled()).toBe(true)
  })

  test('is disabled while paused, even for a member', () => {
    const config = useRewardStateQuery(
      () => 'm1',
      () => true
    )

    expect(config.enabled()).toBe(false)
  })

  test('fetches the confirmed reward state', () => {
    const config = useRewardStateQuery(
      () => 'm1',
      () => false
    )

    config.query()

    expect(fetchRewardStateMock).toHaveBeenCalledOnce()
  })
})
