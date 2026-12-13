import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { readStoredSnapshot } from '@/composables/study-session'
import { useSessionPorts } from '@/views/study-session/composables/use-session-ports'

const {
  bootstrapRefetch,
  cardsRefetch,
  cardsByIdsQueryMock,
  sessionBootstrapQueryMock,
  saveCardMutate,
  deleteCardsMutate
} = vi.hoisted(() => ({
  bootstrapRefetch: vi.fn(),
  cardsRefetch: vi.fn(),
  cardsByIdsQueryMock: vi.fn(),
  sessionBootstrapQueryMock: vi.fn(),
  saveCardMutate: vi.fn(),
  deleteCardsMutate: vi.fn()
}))

vi.mock('@/api/cards', () => ({
  useSessionBootstrapQuery: (deck_ids) => {
    sessionBootstrapQueryMock(deck_ids)
    return { data: { value: undefined }, refetch: bootstrapRefetch }
  },
  useCardsByIdsQuery: (card_ids) => {
    cardsByIdsQueryMock(card_ids)
    return { data: { value: undefined }, refetch: cardsRefetch }
  },
  useSaveCardMutation: () => ({ mutateAsync: saveCardMutate }),
  useDeleteCardsMutation: () => ({ mutateAsync: deleteCardsMutate })
}))

const { saveMock } = vi.hoisted(() => ({ saveMock: vi.fn() }))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

vi.mock('@/views/study-session/composables/review-saver', () => ({
  useReviewSaver: () => ({ save: saveMock })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

const { mockFlushDeckReviews, mockCloseSessionMutate, mockRecordRoundMutate, runRefetch } =
  vi.hoisted(() => ({
    mockFlushDeckReviews: vi.fn(),
    mockCloseSessionMutate: vi.fn(),
    mockRecordRoundMutate: vi.fn(),
    runRefetch: vi.fn()
  }))

vi.mock('@/api/reviews', () => ({
  useRunQuery: () => ({ refetch: runRefetch }),
  useFlushDeckReviews: () => mockFlushDeckReviews,
  useCloseStudySessionMutation: () => ({ mutateAsync: mockCloseSessionMutate }),
  useRecordRoundMutation: () => ({ mutateAsync: mockRecordRoundMutate })
}))

const VARS = { card_id: 1, deck_id: 1, card: {}, log: {}, session_id: 's' }

function makePorts() {
  const rewards = { award: vi.fn(), spend: vi.fn(), grant: vi.fn() }
  const exit = vi.fn()
  const ports = useSessionPorts({ deck_ids: [1, 2], rewards, exit })

  return { ports, rewards, exit }
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
  mockFlushDeckReviews.mockReset()
  mockCloseSessionMutate.mockReset().mockResolvedValue({ id: 's' })
  mockRecordRoundMutate.mockReset().mockResolvedValue(undefined)
  bootstrapRefetch.mockReset()
  runRefetch
    .mockReset()
    .mockResolvedValue({ status: 'success', data: { stage: 1, tier: 0, moons: [], rounds: [] } })
  cardsRefetch.mockReset()
  cardsByIdsQueryMock.mockReset()
  sessionBootstrapQueryMock.mockReset()
  saveCardMutate.mockReset().mockResolvedValue(undefined)
  deleteCardsMutate.mockReset().mockResolvedValue(undefined)
  localStorage.clear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('api — loading', () => {
  test('fetchBootstrap queries the deck ids and resolves the awaited refetch, not the cache', async () => {
    const data = { decks: [{ id: 1 }], cards: [{ id: 10 }], top_up: [{ id: 20 }] }
    bootstrapRefetch.mockResolvedValueOnce({ status: 'success', data })
    const { ports } = makePorts()

    const bootstrap = await ports.api.fetchBootstrap([1, 2])

    expect(sessionBootstrapQueryMock.mock.calls[0][0]()).toEqual([1, 2])
    expect(bootstrapRefetch).toHaveBeenCalledOnce()
    expect(bootstrap).toEqual({ ...data, run: { stage: 1, tier: 0, moons: [], rounds: [] } })
  })

  test('fetchBootstrap resolves the refetched run', async () => {
    bootstrapRefetch.mockResolvedValueOnce({ status: 'success', data: undefined })
    runRefetch.mockResolvedValueOnce({ status: 'success', data: { stage: 5, tier: 1, moons: [] } })
    const { ports } = makePorts()

    const bootstrap = await ports.api.fetchBootstrap([1, 2])

    expect(bootstrap.run).toEqual({ stage: 5, tier: 1, moons: [] })
  })

  test('fetchBootstrap rejects when the run refetch fails', async () => {
    bootstrapRefetch.mockResolvedValueOnce({ status: 'success', data: undefined })
    runRefetch.mockResolvedValueOnce({ status: 'error', data: undefined, error: 'x' })
    const { ports } = makePorts()

    await expect(ports.api.fetchBootstrap([1, 2])).rejects.toThrow()
  })

  test('fetchBootstrap fills an empty answer with no decks, no cards and no top-up', async () => {
    bootstrapRefetch.mockResolvedValueOnce({ status: 'success', data: undefined })
    const { ports } = makePorts()

    const bootstrap = await ports.api.fetchBootstrap([1, 2])

    expect(bootstrap).toEqual({
      decks: [],
      cards: [],
      top_up: [],
      run: { stage: 1, tier: 0, moons: [], rounds: [] }
    })
  })

  test('fetchBootstrap rejects when the refetch fails', async () => {
    bootstrapRefetch.mockResolvedValueOnce({ status: 'error', data: undefined, error: 'x' })
    const { ports } = makePorts()

    await expect(ports.api.fetchBootstrap([1, 2])).rejects.toThrow()
  })

  test('fetchCards queries the given ids and resolves the refetched cards', async () => {
    const cards = [{ id: 10 }, { id: 11 }]
    cardsRefetch.mockResolvedValueOnce({ status: 'success', data: cards })
    const { ports } = makePorts()

    const fetched = await ports.api.fetchCards([10, 11])

    expect(cardsByIdsQueryMock.mock.calls[0][0].value).toEqual([10, 11])
    expect(fetched).toEqual(cards)
  })

  test('fetchCards rejects when the refetch fails', async () => {
    cardsRefetch.mockResolvedValueOnce({ status: 'error', data: undefined, error: 'x' })
    const { ports } = makePorts()

    await expect(ports.api.fetchCards([10])).rejects.toThrow()
  })
})

describe('api', () => {
  test('saveReview resolves to the saver outcome for the vars', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { ports } = makePorts()

    const outcome = await ports.api.saveReview(VARS)

    expect(saveMock).toHaveBeenCalledWith(VARS)
    expect(outcome).toBe('failed')
  })

  test('flushDeckReviews invalidates the given decks', () => {
    const { ports } = makePorts()

    ports.api.flushDeckReviews([3, 4])

    expect(mockFlushDeckReviews).toHaveBeenCalledWith([3, 4])
  })

  test('closeSession closes the given session and resolves with nothing', async () => {
    const { ports } = makePorts()

    const closed = await ports.api.closeSession('sess-close')

    expect(mockCloseSessionMutate).toHaveBeenCalledExactlyOnceWith('sess-close')
    expect(closed).toBeUndefined()
  })

  test('closeSession rejects when the close fails', async () => {
    mockCloseSessionMutate.mockRejectedValueOnce(new Error('offline'))
    const { ports } = makePorts()

    await expect(ports.api.closeSession('s')).rejects.toThrow('offline')
  })

  test('recordRound records the round against its session and resolves with nothing', async () => {
    const round = { target: 10, score: 12, cleared: true }
    const effect = { kind: 'record-round', session_id: 'sess-round', round }
    const { ports } = makePorts()

    const recorded = await ports.api.recordRound(effect)

    expect(mockRecordRoundMutate).toHaveBeenCalledExactlyOnceWith(effect)
    expect(recorded).toBeUndefined()
  })

  test('recordRound rejects when the write fails', async () => {
    mockRecordRoundMutate.mockRejectedValueOnce(new Error('offline'))
    const { ports } = makePorts()

    await expect(ports.api.recordRound({ session_id: 's' })).rejects.toThrow('offline')
  })
})

describe('api — card writes', () => {
  test('saveCard persists the values against the card', async () => {
    const card = { id: 7, deck_id: 1 }
    const { ports } = makePorts()

    await ports.api.saveCard(card, { front_text: 'Hello' })

    expect(saveCardMutate).toHaveBeenCalledExactlyOnceWith({
      card,
      values: { front_text: 'Hello' }
    })
  })

  test('saveCard rejects when the save fails', async () => {
    saveCardMutate.mockRejectedValueOnce(new Error('offline'))
    const { ports } = makePorts()

    await expect(ports.api.saveCard({ id: 7 }, {})).rejects.toThrow('offline')
  })

  test('deleteCards deletes the given cards and resolves with nothing', async () => {
    const cards = [{ id: 1 }, { id: 2 }]
    deleteCardsMutate.mockResolvedValueOnce({ deleted: 2 })
    const { ports } = makePorts()

    const deleted = await ports.api.deleteCards(cards)

    expect(deleteCardsMutate).toHaveBeenCalledExactlyOnceWith(cards)
    expect(deleted).toBeUndefined()
  })

  test('deleteCards rejects when the delete fails', async () => {
    deleteCardsMutate.mockRejectedValueOnce(new Error('offline'))
    const { ports } = makePorts()

    await expect(ports.api.deleteCards([{ id: 1 }])).rejects.toThrow('offline')
  })
})

describe('storage', () => {
  test('read returns the stored snapshot', () => {
    localStorage.setItem('study-session', '{"version":2}')
    const { ports } = makePorts()

    expect(ports.storage.read()).toEqual({ version: 2 })
  })

  test('write stores the snapshot', () => {
    const { ports } = makePorts()

    ports.storage.write({ version: 2, queue: [1] })

    expect(readStoredSnapshot()).toEqual({ version: 2, queue: [1] })
  })

  test('clear removes the stored snapshot', () => {
    localStorage.setItem('study-session', '{}')
    const { ports } = makePorts()

    ports.storage.clear()

    expect(localStorage.getItem('study-session')).toBeNull()
  })
})

describe('clock', () => {
  test('now reads the current time', () => {
    vi.useFakeTimers({ now: new Date('2026-03-01T12:00:00Z') })
    const { ports } = makePorts()

    expect(ports.clock.now()).toEqual(new Date('2026-03-01T12:00:00Z'))
  })

  test('after fires once the delay passes, not before', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const { ports } = makePorts()

    ports.clock.after(1000, fn)
    vi.advanceTimersByTime(999)

    expect(fn).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)

    expect(fn).toHaveBeenCalledOnce()
  })

  test('cancelling an after keeps it from firing', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const { ports } = makePorts()

    const cancel = ports.clock.after(1000, fn)
    cancel()
    vi.advanceTimersByTime(1000)

    expect(fn).not.toHaveBeenCalled()
  })
})

describe('random', () => {
  test('next draws from Math.random', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.42)
    const { ports } = makePorts()

    expect(ports.random.next()).toBe(0.42)
  })

  test('uuid mints a random uuid', () => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce('minted')
    const { ports } = makePorts()

    expect(ports.random.uuid()).toBe('minted')
  })
})

describe('rewards and host', () => {
  test('rewards is the given rewards port', () => {
    const { ports, rewards } = makePorts()

    expect(ports.rewards).toBe(rewards)
  })

  test('exit leaves through the given exit', () => {
    const { ports, exit } = makePorts()

    ports.host.exit()

    expect(exit).toHaveBeenCalledOnce()
  })
})

describe('notices', () => {
  test('saveFailed shows a non-blocking notice with no reload action', () => {
    const { ports } = makePorts()

    ports.notices.saveFailed()

    expect(mockNotice.error).toHaveBeenCalledWith('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
    const [, options] = mockNotice.error.mock.calls[0]
    expect(options.variant).toBeUndefined()
    expect(options.actions).toBeUndefined()
  })

  test('loadFailed shows the load error panel with a retry action', () => {
    const retry = vi.fn()
    const { ports } = makePorts()

    ports.notices.loadFailed(retry)

    const [message, options] = mockNotice.error.mock.calls[0]
    const action = options.actions.find((a) => a.label === 'notice.retry-label')
    expect(message).toBe('study-session.load-error')
    expect(options).toMatchObject({ subMessage: 'study-session.load-error-sub', variant: 'panel' })
    action.onClick()
    expect(retry).toHaveBeenCalledOnce()
  })

  test('cardSaveFailed shows the card save error', () => {
    const { ports } = makePorts()

    ports.notices.cardSaveFailed()

    expect(mockNotice.error).toHaveBeenCalledExactlyOnceWith('toast.error.card-save-failed')
  })

  test('deleteFailed shows the delete error', () => {
    const { ports } = makePorts()

    ports.notices.deleteFailed()

    expect(mockNotice.error).toHaveBeenCalledExactlyOnceWith('toast.error.delete-cards-failed')
  })
})
