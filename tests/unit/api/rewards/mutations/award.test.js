import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useMutationSpy, awardPaperclipsMock, cache } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  awardPaperclipsMock: vi.fn(),
  cache: { cancelQueries: vi.fn(), setQueryData: vi.fn() }
}))

vi.mock('@pinia/colada', () => ({
  useMutation: useMutationSpy,
  useQueryCache: () => cache
}))

vi.mock('@/api/rewards/db', () => ({ awardPaperclips: awardPaperclipsMock }))

import { useAwardPaperclipsMutation } from '@/api/rewards/mutations/award'

const awards = [
  {
    key: 'study.session_score',
    occasion: 'session:6161aaaa-6161-6161-6161-616161616101:score',
    amount: 1
  }
]
const vars = { member_id: 'm1', awards }

const synced = vi.fn()

function config() {
  useAwardPaperclipsMutation(synced)
  return useMutationSpy.mock.calls.at(-1)[0]
}

beforeEach(() => {
  useMutationSpy.mockClear()
  awardPaperclipsMock.mockReset()
  cache.cancelQueries.mockClear()
  cache.setQueryData.mockClear()
  synced.mockClear()
})

describe('useAwardPaperclipsMutation', () => {
  test('mutation sends only the awards and resolves with the returned balance', async () => {
    awardPaperclipsMock.mockResolvedValueOnce(9)

    await expect(config().mutation(vars)).resolves.toBe(9)
    expect(awardPaperclipsMock).toHaveBeenCalledWith(awards)
  })

  test('onMutate cancels the in-flight balance refresh for the member and returns its key', () => {
    const target = config().onMutate(vars)

    expect(target).toEqual({ key: ['paperclip-balance', 'm1'] })
    expect(cache.cancelQueries).toHaveBeenCalledWith({
      key: ['paperclip-balance', 'm1'],
      exact: true
    })
  })

  test('onSuccess marks the awards synced and adopts the server balance', () => {
    config().onSuccess(9, vars, { key: ['paperclip-balance', 'm1'] })

    expect(synced).toHaveBeenCalledWith(awards)
    expect(cache.setQueryData).toHaveBeenCalledWith(['paperclip-balance', 'm1'], 9)
  })
})
