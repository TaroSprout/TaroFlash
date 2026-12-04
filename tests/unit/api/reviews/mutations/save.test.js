import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { useQueryCacheSpy, invalidateSpy } = vi.hoisted(() => ({
  useQueryCacheSpy: vi.fn(() => ({ invalidateQueries: invalidateSpy })),
  invalidateSpy: vi.fn()
}))

vi.mock('@pinia/colada', () => ({
  useQueryCache: useQueryCacheSpy
}))

import { useFlushDeckReviews } from '@/api/reviews/mutations/save'

beforeEach(() => {
  useQueryCacheSpy.mockClear()
  invalidateSpy.mockClear()
})

describe('useFlushDeckReviews', () => {
  // ['decks'] is the newly added key — it's what the dashboard's due counts read.
  // exact: true keeps it off ['decks', 'count'], which no review can ever change.
  test('invalidates ["deck", deck_id] and ["cards", deck_id] per deck, and ["decks"] exactly once', () => {
    const flush = useFlushDeckReviews()

    flush([7, 9])

    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['deck', 7] })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['cards', 7] })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['deck', 9] })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['cards', 9] })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['decks'], exact: true })
    expect(invalidateSpy).toHaveBeenCalledTimes(5)
  })
})
