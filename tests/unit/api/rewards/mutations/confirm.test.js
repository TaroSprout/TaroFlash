import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useMutationSpy, queryCache, confirmRewardEventsMock } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  queryCache: { cancelQueries: vi.fn(), setQueryData: vi.fn() },
  confirmRewardEventsMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({
  useMutation: useMutationSpy,
  useQueryCache: () => queryCache
}))
vi.mock('@/api/rewards/db', () => ({ confirmRewardEvents: confirmRewardEventsMock }))

import { useConfirmRewardEventsMutation } from '@/api/rewards/mutations/confirm'

const EVENTS = [{ id: 'e1' }]
const VARS = { member_id: 'm1', events: EVENTS }
const RESPONSE = { state: { balance: 2, remainder: 10 }, events: {} }

beforeEach(() => {
  useMutationSpy.mockClear()
  queryCache.cancelQueries.mockClear()
  queryCache.setQueryData.mockClear()
  confirmRewardEventsMock.mockReset()
})

describe('useConfirmRewardEventsMutation', () => {
  test('sends only the events to the confirm call', async () => {
    confirmRewardEventsMock.mockResolvedValueOnce(RESPONSE)
    const config = useConfirmRewardEventsMutation(vi.fn())

    await expect(config.mutation(VARS)).resolves.toBe(RESPONSE)
    expect(confirmRewardEventsMock).toHaveBeenCalledWith(EVENTS)
  })

  test('cancels the member state refetch in flight when a send starts', () => {
    const config = useConfirmRewardEventsMutation(vi.fn())

    const target = config.onMutate(VARS)

    expect(queryCache.cancelQueries).toHaveBeenCalledWith({
      key: ['reward-state', 'm1'],
      exact: true
    })
    expect(target).toEqual({ key: ['reward-state', 'm1'] })
  })

  test('on success hands the response and sent events to settle, then writes the state', () => {
    const settle = vi.fn()
    const config = useConfirmRewardEventsMutation(settle)
    const key = ['reward-state', 'm1']

    config.onSuccess(RESPONSE, VARS, { key })

    expect(settle).toHaveBeenCalledWith(RESPONSE, EVENTS)
    expect(queryCache.setQueryData).toHaveBeenCalledWith(key, RESPONSE.state)
  })

  test('writes the state into the cache after settle ran', () => {
    const order = []
    const settle = vi.fn(() => order.push('settle'))
    queryCache.setQueryData.mockImplementationOnce(() => order.push('state'))
    const config = useConfirmRewardEventsMutation(settle)

    config.onSuccess(RESPONSE, VARS, { key: ['reward-state', 'm1'] })

    expect(order).toEqual(['settle', 'state'])
  })
})
