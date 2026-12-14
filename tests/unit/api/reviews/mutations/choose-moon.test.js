import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { chooseMoonMock, invalidateQueries } = vi.hoisted(() => ({
  chooseMoonMock: vi.fn(),
  invalidateQueries: vi.fn()
}))

vi.mock('@pinia/colada', () => ({
  useMutation: (config) => config,
  useQuery: vi.fn(),
  useQueryCache: () => ({ invalidateQueries })
}))

vi.mock('@/api/reviews/db', () => ({ chooseMoon: chooseMoonMock }))

import { useChooseMoonMutation } from '@/api/reviews/mutations'

const VARS = { session_id: 'session-1', moon: 'eclipse' }

beforeEach(() => {
  chooseMoonMock.mockReset().mockResolvedValue(undefined)
  invalidateQueries.mockClear()
})

describe('useChooseMoonMutation', () => {
  test('saves the chosen moon through the db call', async () => {
    await useChooseMoonMutation().mutation(VARS)

    expect(chooseMoonMock).toHaveBeenCalledWith(VARS)
  })

  test('rejects when the db call fails', async () => {
    chooseMoonMock.mockRejectedValueOnce(new Error('boom'))

    await expect(useChooseMoonMutation().mutation(VARS)).rejects.toThrow('boom')
  })

  test('refreshes the run once the choice settles', () => {
    useChooseMoonMutation().onSettled()

    expect(invalidateQueries).toHaveBeenCalledWith({ key: ['run'] })
  })
})
