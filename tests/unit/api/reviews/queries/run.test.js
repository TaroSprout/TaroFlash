import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useQuerySpy, fetchRunMock } = vi.hoisted(() => ({
  useQuerySpy: vi.fn((cfg) => cfg),
  fetchRunMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useQuery: useQuerySpy }))

vi.mock('@/api/reviews/db', () => ({ fetchRun: fetchRunMock }))

import { runKey, useRunQuery } from '@/api/reviews/queries/run'

beforeEach(() => {
  useQuerySpy.mockClear()
  fetchRunMock.mockReset().mockResolvedValue({
    stage: 2,
    tier: 0,
    moons: [],
    rounds: [{ stage: 1, score: 120, target: 100 }]
  })
})

describe('useRunQuery', () => {
  test('keys the run as ["run"]', () => {
    const { key } = useRunQuery()

    expect(runKey()).toEqual(['run'])
    expect(key()).toEqual(['run'])
  })

  test('waits to be asked for by hand', () => {
    const { enabled } = useRunQuery()

    expect(enabled()).toBe(false)
  })

  test('reads the run through the db call', async () => {
    const { query } = useRunQuery()

    await expect(query()).resolves.toEqual({
      stage: 2,
      tier: 0,
      moons: [],
      rounds: [{ stage: 1, score: 120, target: 100 }]
    })
    expect(fetchRunMock).toHaveBeenCalledOnce()
  })
})
