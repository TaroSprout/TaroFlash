import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { useSessionCards } from '@/views/study-session/composables/session-cards'
import { UNOPENED, reduce } from '@/views/study-session/study-session'
import { card } from '../../../fixtures/card'
import { withSetup } from '@tests/helpers/mount-composable'

const {
  bootstrapRefetchImpl,
  restoreRefetchImpl,
  cardsByIdsQueryMock,
  sessionBootstrapQueryMock,
  readStoredSnapshotMock
} = vi.hoisted(() => ({
  bootstrapRefetchImpl: { current: vi.fn() },
  restoreRefetchImpl: { current: vi.fn() },
  cardsByIdsQueryMock: vi.fn(),
  sessionBootstrapQueryMock: vi.fn(),
  readStoredSnapshotMock: vi.fn(() => undefined)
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
  readStoredSnapshot: (...args) => readStoredSnapshotMock(...args)
}))

const SESSION_ID = '33333333-0000-4000-8000-000000000000'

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

const shells = []

function makeShell(deck_ids = [1]) {
  const events = []
  let state = UNOPENED

  function dispatch(event) {
    events.push(event)
    state = reduce(state, event).state
  }

  const draft = vi.fn((cards) => ({ cards, sides: {} }))
  const setup = withSetup(() =>
    useSessionCards({ deck_ids, session: () => state, dispatch, draft })
  )
  shells.push(setup)

  return { events, draft, retry: setup.result.retry, state: () => state }
}

function typesOf(events) {
  return events.map((event) => event.type)
}

function eventOf(events, type) {
  return events.find((event) => event.type === type)
}

describe('useSessionCards', () => {
  beforeEach(() => {
    bootstrapRefetchImpl.current = vi.fn()
    restoreRefetchImpl.current = vi.fn()
    cardsByIdsQueryMock.mockClear()
    sessionBootstrapQueryMock.mockClear()
    readStoredSnapshotMock.mockReset().mockReturnValue(undefined)
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(SESSION_ID)
  })

  afterEach(() => {
    while (shells.length > 0) shells.pop().unmount()
    vi.restoreAllMocks()
  })

  describe('opening', () => {
    test('opens with the deck ids and whatever snapshot is stored', () => {
      const stored = snapshot({ queue: [10] })
      readStoredSnapshotMock.mockReturnValue(stored)
      bootstrapRefetchImpl.current = vi.fn().mockReturnValue(new Promise(() => {}))

      const { events } = makeShell([1, 2])

      expect(events[0]).toEqual({ type: 'opened', deck_ids: [1, 2], stored })
    })

    test('fetches nothing when there are no decks to study', async () => {
      const { events } = makeShell([])
      await flushPromises()

      expect(typesOf(events)).toEqual(['opened'])
      expect(bootstrapRefetchImpl.current).not.toHaveBeenCalled()
    })

    test('passes the deck ids through to the bootstrap query', () => {
      bootstrapRefetchImpl.current = vi.fn().mockReturnValue(new Promise(() => {}))

      makeShell([1, 2, 3])

      expect(sessionBootstrapQueryMock.mock.calls[0][0]()).toEqual([1, 2, 3])
    })
  })

  describe('a fresh session', () => {
    test('reports the awaited bootstrap with a drafted queue, minted id and load time', async () => {
      const cards = card.many(3)
      const decks = [makeDeck({ id: 42 })]
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess(decks, cards))

      const { events, draft } = makeShell([42])
      await flushPromises()

      const loaded = eventOf(events, 'bootstrap-loaded')
      expect(bootstrapRefetchImpl.current).toHaveBeenCalledOnce()
      expect(draft).toHaveBeenCalledWith(cards, decks)
      expect(loaded).toMatchObject({
        attempt: 1,
        decks,
        draft: { session_id: SESSION_ID, cards, sides: {} }
      })
      expect(loaded.at).toBeInstanceOf(Date)
    })

    test('drafts an empty queue when the bootstrap returns no cards', async () => {
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([], undefined))

      const { events } = makeShell()
      await flushPromises()

      expect(eventOf(events, 'bootstrap-loaded').draft.cards).toEqual([])
    })

    test('lands live without fetching any cards by id', async () => {
      bootstrapRefetchImpl.current = vi
        .fn()
        .mockResolvedValue(bootstrapSuccess([makeDeck()], card.many(2)))

      const { state } = makeShell()
      await flushPromises()

      expect(state().status).toBe('live')
      expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
    })
  })

  describe('a failed load', () => {
    test('reports a failed bootstrap for its attempt', async () => {
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'error', data: null })

      const { events, state } = makeShell()
      await flushPromises()

      expect(typesOf(events)).toEqual(['opened', 'load-failed'])
      expect(eventOf(events, 'load-failed')).toEqual({ type: 'load-failed', attempt: 1 })
      expect(state().status).toBe('load-failed')
    })

    test('a retry reports it, then loads again under the new attempt', async () => {
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'error', data: null })
      const { events, retry } = makeShell()
      await flushPromises()
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))

      retry()
      await flushPromises()

      expect(typesOf(events)).toEqual(['opened', 'load-failed', 'retried', 'bootstrap-loaded'])
      expect(eventOf(events, 'bootstrap-loaded').attempt).toBe(2)
    })

    test('a failed bootstrap fetches no cards even with a snapshot to resume', async () => {
      readStoredSnapshotMock.mockReturnValue(snapshot({ queue: [10] }))
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'error', data: null })

      makeShell()
      await flushPromises()

      expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
    })
  })

  describe('a refresh-resume', () => {
    test('fetches every snapshot card id — including already-reviewed ones', async () => {
      readStoredSnapshotMock.mockReturnValue(
        snapshot({ queue: [10, 11, 12, 13], entries: [entry(10), entry(12)] })
      )
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))
      restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'success', data: [] })

      makeShell()
      await flushPromises()

      expect(cardsByIdsQueryMock.mock.calls[0][0].value).toEqual([10, 11, 12, 13])
      expect(restoreRefetchImpl.current).toHaveBeenCalledOnce()
    })

    test('reports the fetched cards with a roll per snapshot entry', async () => {
      vi.spyOn(Math, 'random').mockReturnValue(0.5)
      readStoredSnapshotMock.mockReturnValue(
        snapshot({ queue: [10, 11], entries: [entry(10), entry(11)] })
      )
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))
      const fetched = card.many(2)
      restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'success', data: fetched })

      const { events } = makeShell()
      await flushPromises()

      const loaded = eventOf(events, 'restore-loaded')
      expect(typesOf(events)).toEqual(['opened', 'bootstrap-loaded', 'restore-loaded'])
      expect(loaded).toMatchObject({ attempt: 1, cards: fetched, rolls: [0.5, 0.5] })
      expect(loaded.at).toBeInstanceOf(Date)
    })

    test('fetches nothing by id when the snapshot queue is empty', async () => {
      readStoredSnapshotMock.mockReturnValue(snapshot({ queue: [], completed: true }))
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))

      const { events, state } = makeShell()
      await flushPromises()

      expect(typesOf(events)).toEqual(['opened', 'bootstrap-loaded'])
      expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
      expect(state().status).toBe('live')
    })

    test('reports a failed card fetch for its attempt', async () => {
      readStoredSnapshotMock.mockReturnValue(snapshot({ queue: [10] }))
      bootstrapRefetchImpl.current = vi.fn().mockResolvedValue(bootstrapSuccess([makeDeck()], []))
      restoreRefetchImpl.current = vi.fn().mockResolvedValue({ status: 'error', data: null })

      const { events, state } = makeShell()
      await flushPromises()

      expect(typesOf(events)).toEqual(['opened', 'bootstrap-loaded', 'load-failed'])
      expect(state().status).toBe('load-failed')
    })

    test('seeds fresh without a card fetch when the snapshot belongs to other decks', async () => {
      readStoredSnapshotMock.mockReturnValue(snapshot({ deck_ids: [1, 2], queue: [10] }))
      bootstrapRefetchImpl.current = vi
        .fn()
        .mockResolvedValue(bootstrapSuccess([makeDeck()], card.many(2)))

      const { state } = makeShell([1, 3])
      await flushPromises()

      expect(restoreRefetchImpl.current).not.toHaveBeenCalled()
      expect(state().record.session_id).toBe(SESSION_ID)
    })
  })
})
