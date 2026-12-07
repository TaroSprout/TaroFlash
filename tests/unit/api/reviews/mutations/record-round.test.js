import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useMutationSpy, recordRoundMock } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  recordRoundMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useMutation: useMutationSpy }))

vi.mock('@/api/reviews/db', () => ({ recordRound: recordRoundMock }))

import { useRecordRoundMutation } from '@/api/reviews/mutations/record-round'

const VARS = {
  session_id: 'session-1',
  round: { target: 10, score: 12, retention_factor: 1, cleared: true }
}

beforeEach(() => {
  useMutationSpy.mockClear()
  recordRoundMock.mockReset().mockResolvedValue(undefined)
})

describe('useRecordRoundMutation', () => {
  test('records the round through the db call', async () => {
    const { mutation } = useRecordRoundMutation()

    await mutation(VARS)

    expect(recordRoundMock).toHaveBeenCalledWith(VARS)
  })

  test('rejects when the db call fails', async () => {
    recordRoundMock.mockRejectedValueOnce(new Error('boom'))
    const { mutation } = useRecordRoundMutation()

    await expect(mutation(VARS)).rejects.toThrow('boom')
  })
})
