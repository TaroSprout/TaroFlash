import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { useReviewSaver } from '@/views/study-session/composables/review-saver'

const { storeSave } = vi.hoisted(() => ({ storeSave: vi.fn() }))

vi.mock('@/stores/reviews', () => ({
  useReviewsStore: () => ({ save: storeSave })
}))

const vars = { card_id: 1, deck_id: 1, card: {}, log: {}, session_id: 's1' }

beforeEach(() => {
  storeSave.mockReset()
})

describe('useReviewSaver', () => {
  test('passes the rating through to the reviews store', async () => {
    storeSave.mockResolvedValueOnce(undefined)
    const { save } = useReviewSaver()

    await save(vars)

    expect(storeSave).toHaveBeenCalledExactlyOnceWith(vars)
  })

  test('resolves "saved" only once the store has kept the rating', async () => {
    const stored = Promise.withResolvers()
    storeSave.mockReturnValueOnce(stored.promise)
    const { save } = useReviewSaver()
    const outcome = vi.fn()

    save(vars).then(outcome)
    await Promise.resolve()
    expect(outcome).not.toHaveBeenCalled()

    stored.resolve()

    await vi.waitFor(() => expect(outcome).toHaveBeenCalledWith('saved'))
  })

  test('resolves "failed" when the store cannot keep the rating', async () => {
    storeSave.mockRejectedValueOnce(new Error('storage'))
    const { save } = useReviewSaver()

    await expect(save(vars)).resolves.toBe('failed')
  })
})
