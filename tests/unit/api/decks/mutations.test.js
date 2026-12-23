import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const {
  useMutationSpy,
  invalidateSpy,
  upsertDeckMock,
  deleteDeckMock,
  getQueryDataMock,
  setQueryDataMock
} = vi.hoisted(() => {
  return {
    useMutationSpy: vi.fn((cfg) => cfg),
    invalidateSpy: vi.fn(),
    upsertDeckMock: vi.fn().mockResolvedValue(undefined),
    deleteDeckMock: vi.fn().mockResolvedValue(undefined),
    getQueryDataMock: vi.fn(),
    setQueryDataMock: vi.fn()
  }
})

vi.mock('@pinia/colada', () => ({
  useMutation: useMutationSpy,
  useQueryCache: () => ({
    invalidateQueries: invalidateSpy,
    getQueryData: getQueryDataMock,
    setQueryData: setQueryDataMock
  })
}))

vi.mock('@/api/decks/db', () => ({
  upsertDeck: upsertDeckMock,
  deleteDeck: deleteDeckMock
}))

import { useUpsertDeckMutation } from '@/api/decks/mutations/upsert'
import { useDeleteDeckMutation } from '@/api/decks/mutations/delete'

beforeEach(() => {
  useMutationSpy.mockClear()
  invalidateSpy.mockClear()
  upsertDeckMock.mockClear()
  deleteDeckMock.mockClear()
  getQueryDataMock.mockReset()
  setQueryDataMock.mockReset()
})

function configFrom(hook) {
  hook()
  return useMutationSpy.mock.calls.at(-1)[0]
}

describe('useUpsertDeckMutation', () => {
  test.each([
    ['create', { title: 'brand new' }],
    ['update', { id: 1, title: 'new' }]
  ])('mutation delegates to upsertDeck for a deck %s', async (_kind, deck) => {
    const { mutation } = configFrom(useUpsertDeckMutation)
    await mutation(deck)
    expect(upsertDeckMock).toHaveBeenCalledWith(deck)
  })

  test('the deck payload handed to upsertDeck carries no pending or client_key field', async () => {
    const { mutation } = configFrom(useUpsertDeckMutation)
    const deck = { id: 1, title: 'new' }
    await mutation(deck)
    const sent = upsertDeckMock.mock.calls.at(-1)[0]
    expect(sent).not.toHaveProperty('pending')
    expect(sent).not.toHaveProperty('client_key')
  })

  describe('onMutate — pending insert', () => {
    test('inserts a pending row into the ["decks"] cache only when deck.id is undefined', () => {
      getQueryDataMock.mockReturnValue([{ id: 1, title: 'existing' }])
      const { onMutate } = configFrom(useUpsertDeckMutation)

      const { client_key } = onMutate({ title: 'brand new' })

      expect(typeof client_key).toBe('string')
      expect(setQueryDataMock).toHaveBeenCalledWith(
        ['decks'],
        expect.arrayContaining([
          { id: 1, title: 'existing' },
          expect.objectContaining({ title: 'brand new', pending: true, client_key })
        ])
      )
    })

    test('an update (deck.id present) inserts nothing and returns no client_key', () => {
      const { onMutate } = configFrom(useUpsertDeckMutation)

      const { client_key } = onMutate({ id: 7, title: 'existing' })

      expect(client_key).toBeUndefined()
      expect(setQueryDataMock).not.toHaveBeenCalled()
    })

    test("a pending row's id is its client_key, unique across concurrent creates", () => {
      getQueryDataMock.mockReturnValue([])
      const { onMutate } = configFrom(useUpsertDeckMutation)

      const keys = ['first', 'second'].map((title) => onMutate({ title }).client_key)
      const ids = setQueryDataMock.mock.calls.map(([, decks]) => decks.at(-1).id)

      expect(ids).toEqual(keys)
      expect(new Set(ids).size).toBe(2)
    })

    test('falls back to an empty list when the cache holds nothing yet', () => {
      getQueryDataMock.mockReturnValue(undefined)
      const { onMutate } = configFrom(useUpsertDeckMutation)

      onMutate({ title: 'first' })

      expect(setQueryDataMock).toHaveBeenCalledWith(
        ['decks'],
        expect.arrayContaining([expect.objectContaining({ title: 'first', pending: true })])
      )
    })
  })

  describe('onSuccess — confirm pending row', () => {
    test('replaces the pending row in place, preserving its client_key', () => {
      const client_key = 'pending-key-1'
      getQueryDataMock.mockReturnValue([
        { id: client_key, title: 'brand new', pending: true, client_key },
        { id: 2, title: 'other' }
      ])
      const { onSuccess } = configFrom(useUpsertDeckMutation)

      onSuccess({ id: 42, title: 'brand new' }, { title: 'brand new' }, { client_key })

      expect(setQueryDataMock).toHaveBeenCalledWith(
        ['decks'],
        [
          { id: 42, title: 'brand new', client_key },
          { id: 2, title: 'other' }
        ]
      )
    })

    test('does nothing when client_key is undefined (update path)', () => {
      const { onSuccess } = configFrom(useUpsertDeckMutation)
      onSuccess(
        { id: 42, title: 'updated' },
        { id: 42, title: 'updated' },
        { client_key: undefined }
      )
      expect(setQueryDataMock).not.toHaveBeenCalled()
    })

    test('does nothing when the cache holds no list at all', () => {
      getQueryDataMock.mockReturnValue(undefined)
      const { onSuccess } = configFrom(useUpsertDeckMutation)
      onSuccess({ id: 42, title: 'brand new' }, { title: 'brand new' }, { client_key: 'some-key' })
      expect(setQueryDataMock).not.toHaveBeenCalled()
    })
  })

  describe('onError — rollback pending row', () => {
    test('removes the pending row when client_key is present', () => {
      const client_key = 'pending-key-2'
      getQueryDataMock.mockReturnValue([
        { id: client_key, title: 'brand new', pending: true, client_key },
        { id: 2, title: 'other' }
      ])
      const { onError } = configFrom(useUpsertDeckMutation)

      onError(new Error('boom'), { title: 'brand new' }, { client_key })

      expect(setQueryDataMock).toHaveBeenCalledWith(['decks'], [{ id: 2, title: 'other' }])
    })

    test('does nothing when client_key is undefined (update path)', () => {
      const { onError } = configFrom(useUpsertDeckMutation)
      onError(new Error('boom'), { id: 2, title: 'x' }, { client_key: undefined })
      expect(setQueryDataMock).not.toHaveBeenCalled()
    })

    test('does nothing when the cache holds no list at all', () => {
      getQueryDataMock.mockReturnValue(undefined)
      const { onError } = configFrom(useUpsertDeckMutation)
      onError(new Error('boom'), { title: 'brand new' }, { client_key: 'some-key' })
      expect(setQueryDataMock).not.toHaveBeenCalled()
    })
  })

  test('onSettled invalidates ["decks"] so the dashboard list refreshes', () => {
    const { onSettled } = configFrom(useUpsertDeckMutation)
    onSettled(undefined, undefined, { id: 42, title: 'x' })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['decks'] })
  })

  test('onSettled invalidates ["deck", id] so the detail view refreshes when it exists', () => {
    const { onSettled } = configFrom(useUpsertDeckMutation)
    onSettled(undefined, undefined, { id: 42, title: 'x' })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['deck', 42] })
  })

  test('onSettled skips ["deck", id] invalidation when the deck has no id (insert path)', () => {
    const { onSettled } = configFrom(useUpsertDeckMutation)
    onSettled(undefined, undefined, { title: 'brand new' })
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['decks'] })
    const detailCalls = invalidateSpy.mock.calls.filter((c) => c[0].key[0] === 'deck')
    expect(detailCalls).toHaveLength(0)
  })

  test('onSettled skips both invalidations on a failed create — nothing changed server-side', () => {
    const { onSettled } = configFrom(useUpsertDeckMutation)
    onSettled(undefined, new Error('boom'), { title: 'x' })
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  test('onSettled skips both invalidations on a failed update, including ["deck", id]', () => {
    const { onSettled } = configFrom(useUpsertDeckMutation)
    onSettled(undefined, new Error('boom'), { id: 1, title: 'x' })
    expect(invalidateSpy).not.toHaveBeenCalled()
  })
})

describe('useDeleteDeckMutation', () => {
  test('mutation delegates to deleteDeck with the id', async () => {
    const { mutation } = configFrom(useDeleteDeckMutation)
    await mutation(42)
    expect(deleteDeckMock).toHaveBeenCalledWith(42)
  })

  test('onSettled invalidates ["decks"] so the dashboard list refreshes', () => {
    const { onSettled } = configFrom(useDeleteDeckMutation)
    onSettled(undefined, undefined, 42)
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['decks'] })
  })

  test('on success, invalidates ["deck", id] with refetchActive=false so no 404 refetch', () => {
    const { onSettled } = configFrom(useDeleteDeckMutation)
    onSettled(undefined, undefined, 42)
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['deck', 42] }, false)
  })

  test('on error, skips ["deck", id] invalidation (row still exists, keep cache)', () => {
    const { onSettled } = configFrom(useDeleteDeckMutation)
    onSettled(undefined, new Error('boom'), 42)
    const detailCalls = invalidateSpy.mock.calls.filter((c) => c[0].key[0] === 'deck')
    expect(detailCalls).toHaveLength(0)
    // List invalidation still fires regardless — harmless on error
    expect(invalidateSpy).toHaveBeenCalledWith({ key: ['decks'] })
  })
})
