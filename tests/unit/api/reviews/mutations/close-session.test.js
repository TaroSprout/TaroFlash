import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useMutationSpy, closeStudySessionMock } = vi.hoisted(() => ({
  useMutationSpy: vi.fn((cfg) => cfg),
  closeStudySessionMock: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useMutation: useMutationSpy }))

vi.mock('@/api/reviews/db', () => ({ closeStudySession: closeStudySessionMock }))

import { useCloseStudySessionMutation } from '@/api/reviews/mutations/close-session'

beforeEach(() => {
  useMutationSpy.mockClear()
  closeStudySessionMock.mockReset()
  closeStudySessionMock.mockResolvedValue(undefined)
})

describe('useCloseStudySessionMutation', () => {
  test('closes the given session through the db call', async () => {
    const { mutation } = useCloseStudySessionMutation()

    await mutation('session-1')

    expect(closeStudySessionMock).toHaveBeenCalledWith('session-1')
  })

  test('resolves with nothing, since closing pays no earnings', async () => {
    const { mutation } = useCloseStudySessionMutation()

    await expect(mutation('session-1')).resolves.toBeUndefined()
  })

  test('rejects when the db call fails', async () => {
    closeStudySessionMock.mockRejectedValueOnce(new Error('boom'))
    const { mutation } = useCloseStudySessionMutation()

    await expect(mutation('session-1')).rejects.toThrow('boom')
  })
})
