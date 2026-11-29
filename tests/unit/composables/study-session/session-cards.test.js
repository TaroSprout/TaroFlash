import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useSessionCards } from '@/views/study-session/composables/session-cards'
import { card } from '../../../fixtures/card'
import { withSetup } from '@tests/helpers/mount-composable'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const {
  bootstrapRefetchImpl,
  restoreRefetchImpl,
  cardsByIdsQueryMock,
  sessionBootstrapQueryMock,
  readStoredSnapshotMock,
  clearPersistedSessionMock
} = vi.hoisted(() => ({
  bootstrapRefetchImpl: { current: vi.fn() },
  restoreRefetchImpl: { current: vi.fn() },
  cardsByIdsQueryMock: vi.fn(),
  sessionBootstrapQueryMock: vi.fn(),
  readStoredSnapshotMock: vi.fn(() => undefined),
  clearPersistedSessionMock: vi.fn()
}))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: (...args) => {
    sessionBootstrapQueryMock(...args)
    return {
      data: { value: undefined },
      refetch: (...args2) => bootstrapRefetchImpl.current(...args2)
    }
  },
  useCardsByIdsQuery: (...args) => {
    cardsByIdsQueryMock(...args)
    return {
      data: { value: undefined },
      refetch: (...args2) => restoreRefetchImpl.current(...args2)
    }
  }
}))

vi.mock('@/composables/study-session/session-persistence', async (importOriginal) => ({
  ...(await importOriginal()),
  readStoredSnapshot: (...args) => readStoredSnapshotMock(...args),
  clearPersistedSession: (...args) => clearPersistedSessionMock(...args)
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function bootstrapSuccess(decks, cards) {
  return { status: 'success', data: { decks, cards }, error: null }
}

function entry(card_id) {
  return { card_id, result: { card_id, passed: true }, review: {}, prior: {}, save: 'saved' }
}

function snapshot(overrides = {}) {
  return {
    version: 2,
    session_id: 'sess-1',
    deck_ids: [1],
    queue: [],
    entries: [],
    sides: {},
    closed: false,
    completed: false,
    ...overrides
  }
}

function makeDeck(overrides = {}) {
  return { id: 1, title: 'Deck', ...overrides }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('useSessionCards', () => {
  let unmount

  beforeEach(() => {
    bootstrapRefetchImpl.current = vi.fn()
    restoreRefetchImpl.current = vi.fn()
    cardsByIdsQueryMock.mockClear()
    sessionBootstrapQueryMock.mockClear()
    readStoredSnapshotMock.mockReset().mockReturnValue(undefined)
    clearPersistedSessionMock.mockReset()
    mockNotice.error.mockReset()
    unmount = null
  })

  afterEach(() => {
    unmount?.()
  })

  // ── Empty deck ids ─────────────────────────────────────────────────────────

  test('calls onMissingDeck and bails when deckIds() is empty', async () => {
    const seed = vi.fn()
    const onMissingDeck = vi.fn()

    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [], seed, restore: vi.fn(), onMissingDeck })
    )
    unmount = setup.unmount

    await nextTick()

    expect(onMissingDeck).toHaveBeenCalledOnce()
    expect(seed).not.toHaveBeenCalled()
    expect(bootstrapRefetchImpl.current).not.toHaveBeenCalled()
  })

  test('loading stays true when deckIds() is empty', async () => {
    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )
    unmount = setup.unmount

    await nextTick()

    expect(setup.result.loading.value).toBe(true)
  })

  // ── Successful bootstrap (no persisted session) — awaits refetch() ─

  test('seeds cards from the awaited refetch() result, not a synchronously-cached value', async () => {
    const cards = card.many(3)
    const decks = [makeDeck({ id: 42 })]
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess(decks, cards))

    const seed = vi.fn()
    const onMissingDeck = vi.fn()

    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [42], seed, restore: vi.fn(), onMissingDeck })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(bootstrapRefetchImpl.current).toHaveBeenCalledOnce()
    expect(onMissingDeck).not.toHaveBeenCalled()
    expect(seed).toHaveBeenCalledWith(cards)
    expect(setup.result.loading.value).toBe(false)
  })

  test('exposes the resolved sessionDecks from the bootstrap', async () => {
    const decks = [makeDeck({ id: 1 }), makeDeck({ id: 2 })]
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess(decks, []))

    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [1, 2],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(setup.result.sessionDecks.value).toEqual(decks)
  })

  test('seeds with an empty array when the bootstrap returns no cards', async () => {
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([], undefined))

    const seed = vi.fn()

    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed, restore: vi.fn(), onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(seed).toHaveBeenCalledWith([])
    expect(setup.result.loading.value).toBe(false)
  })

  test('passes the deckIds getter through to the bootstrap query', () => {
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([], []))
    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [1, 2, 3],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )

    expect(sessionBootstrapQueryMock).toHaveBeenCalledWith(expect.any(Function))
    expect(sessionBootstrapQueryMock.mock.calls[0][0]()).toEqual([1, 2, 3])

    setup.unmount()
  })

  // ── Non-success bootstrap ──────────────────────────────────────────────────

  test('resets loading to false and does NOT seed when the bootstrap returns non-success', async () => {
    bootstrapRefetchImpl.current = vi
      .fn()
      .mockResolvedValue({ status: 'error', data: null, error: 'oops' })

    const seed = vi.fn()

    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed, restore: vi.fn(), onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(seed).not.toHaveBeenCalled()
    expect(setup.result.loading.value).toBe(false)
  })

  test('fires a panel notice with a Retry action when the bootstrap fetch fails', async () => {
    bootstrapRefetchImpl.current = vi
      .fn()
      .mockResolvedValue({ status: 'error', data: null, error: 'oops' })

    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [1],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(mockNotice.error).toHaveBeenCalledWith(
      'study-session.load-error',
      expect.objectContaining({
        variant: 'panel',
        actions: expect.arrayContaining([expect.objectContaining({ label: 'notice.retry-label' })])
      })
    )
  })

  test('clicking the Retry action re-invokes the bootstrap fetch', async () => {
    bootstrapRefetchImpl.current = vi
      .fn()
      .mockResolvedValue({ status: 'error', data: null, error: 'oops' })

    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [1],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(bootstrapRefetchImpl.current).toHaveBeenCalledTimes(1)

    const [, options] = mockNotice.error.mock.calls[0]
    const retry_action = options.actions.find((a) => a.label === 'notice.retry-label')
    retry_action.onClick()
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(bootstrapRefetchImpl.current).toHaveBeenCalledTimes(2)
  })

  // ── loading initial value ──────────────────────────────────────────────────

  test('loading starts as true before mount resolves', () => {
    bootstrapRefetchImpl.current = vi.fn().mockReturnValue(new Promise(() => {})) // never resolves

    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [1],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )
    unmount = setup.unmount

    expect(setup.result.loading.value).toBe(true)
  })

  // ── Restore path (refresh-resume) — restore queue lock ───────

  test('fetches every persisted card id — including already-reviewed ones', async () => {
    const persisted = snapshot({
      deck_ids: [1],
      queue: [10, 11, 12, 13],
      entries: [entry(10), entry(12)],
      completed: false
    })
    readStoredSnapshotMock.mockReturnValue(persisted)
    restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'success', data: [] })
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))

    const setup = withSetup(() =>
      useSessionCards({
        deckIds: () => [1],
        seed: vi.fn(),
        restore: vi.fn(),
        onMissingDeck: vi.fn()
      })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    const passed_ref = cardsByIdsQueryMock.mock.calls[0][0]
    expect(passed_ref.value).toEqual([10, 11, 12, 13])
  })

  test('ignores the bootstrap card list on restore — decks still come from the bootstrap', async () => {
    const persisted = snapshot({ deck_ids: [1], queue: [10], entries: [], completed: false })
    readStoredSnapshotMock.mockReturnValue(persisted)
    const decks = [makeDeck({ id: 1 })]
    bootstrapRefetchImpl.current = vi
      .fn()
      .mockResolvedValue(bootstrapSuccess(decks, [card.one({ overrides: { id: 999 } })]))
    restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'success', data: [] })

    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed: vi.fn(), restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(setup.result.sessionDecks.value).toEqual(decks)
    expect(restore).toHaveBeenCalledWith([], persisted)
  })

  test('calls restore with the fetched remainder and the persisted snapshot on success', async () => {
    const persisted = snapshot({ deck_ids: [1], queue: [10, 11], entries: [], completed: false })
    readStoredSnapshotMock.mockReturnValue(persisted)
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))
    const remainder_cards = card.many(2)
    restoreRefetchImpl.current = vi
      .fn()
      .mockResolvedValue({ status: 'success', data: remainder_cards })

    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed: vi.fn(), restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(restore).toHaveBeenCalledWith(remainder_cards, persisted)
    expect(setup.result.loading.value).toBe(false)
  })

  test('still fetches every persisted card even when all of them were already reviewed', async () => {
    const persisted = snapshot({
      deck_ids: [1],
      queue: [10, 11],
      entries: [entry(10), entry(11)],
      completed: true
    })
    readStoredSnapshotMock.mockReturnValue(persisted)
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))
    restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'success', data: [] })

    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed: vi.fn(), restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    const passed_ref = cardsByIdsQueryMock.mock.calls[0][0]
    expect(passed_ref.value).toEqual([10, 11])
    expect(restoreRefetchImpl.current).toHaveBeenCalled()
    expect(setup.result.loading.value).toBe(false)
  })

  test('calls restore with an empty array (skipping the fetch) when the queue itself is empty', async () => {
    const persisted = snapshot({ deck_ids: [1], queue: [], entries: [], completed: true })
    readStoredSnapshotMock.mockReturnValue(persisted)
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))

    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed: vi.fn(), restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(restore).toHaveBeenCalledWith([], persisted)
    expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
    expect(setup.result.loading.value).toBe(false)
  })

  test('does NOT call restore, but does clear loading, when the remainder fetch does not succeed', async () => {
    readStoredSnapshotMock.mockReturnValue(
      snapshot({
        deck_ids: [1],
        queue: [10],
        entries: [],
        completed: false
      })
    )
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))
    restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'error', data: null })

    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed: vi.fn(), restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(restore).not.toHaveBeenCalled()
    expect(setup.result.loading.value).toBe(false)
    expect(mockNotice.error).toHaveBeenCalledWith(
      'study-session.load-error',
      expect.objectContaining({ variant: 'panel' })
    )
  })

  test('a failing bootstrap fetch does not seed and reports the load error even when a persisted session exists', async () => {
    readStoredSnapshotMock.mockReturnValue(
      snapshot({
        deck_ids: [1],
        queue: [10],
        entries: [],
        completed: false
      })
    )
    bootstrapRefetchImpl.current = vi
      .fn()
      .mockResolvedValue({ status: 'error', data: null, error: 'oops' })

    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed: vi.fn(), restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await new Promise((r) => setTimeout(r, 0))
    await nextTick()

    expect(restore).not.toHaveBeenCalled()
    expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
    expect(setup.result.loading.value).toBe(false)
  })

  test('clears the snapshot and seeds fresh when it belongs to other decks', async () => {
    const persisted = snapshot({ deck_ids: [1, 2], queue: [10], entries: [], completed: false })
    readStoredSnapshotMock.mockReturnValue(persisted)
    const cards = card.many(2)
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], cards))

    const seed = vi.fn()
    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1, 3], seed, restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await flushPromises()

    expect(clearPersistedSessionMock).toHaveBeenCalledOnce()
    expect(restore).not.toHaveBeenCalled()
    expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
    expect(seed).toHaveBeenCalledWith(cards)
    expect(setup.result.loading.value).toBe(false)
  })

  test('restores the snapshot when its decks match in a different order', async () => {
    const persisted = snapshot({ deck_ids: [2, 1], queue: [], entries: [], completed: false })
    readStoredSnapshotMock.mockReturnValue(persisted)
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))

    const seed = vi.fn()
    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1, 2], seed, restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await flushPromises()

    expect(clearPersistedSessionMock).not.toHaveBeenCalled()
    expect(seed).not.toHaveBeenCalled()
    expect(restore).toHaveBeenCalledWith([], persisted)
  })

  test('clears a snapshot with a malformed entry and seeds fresh instead of restoring it', async () => {
    readStoredSnapshotMock.mockReturnValue(snapshot({ queue: [10], entries: [{ card_id: 10 }] }))
    const cards = card.many(2)
    bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], cards))

    const seed = vi.fn()
    const restore = vi.fn()
    const setup = withSetup(() =>
      useSessionCards({ deckIds: () => [1], seed, restore, onMissingDeck: vi.fn() })
    )
    unmount = setup.unmount

    await flushPromises()

    expect(clearPersistedSessionMock).toHaveBeenCalledOnce()
    expect(restore).not.toHaveBeenCalled()
    expect(seed).toHaveBeenCalledWith(cards)
  })
})
