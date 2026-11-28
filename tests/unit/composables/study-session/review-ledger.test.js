import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { useReviewLedger } from '@/views/study-session/composables/review-ledger'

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

const VARS = { card_id: 1, deck_id: 1, card: {}, log: {}, session_id: 's' }

function makeLedger(card_states = { 1: 'pending', 2: 'pending' }) {
  const cards = shallowRef(
    Object.entries(card_states).map(([id, state]) => ({ id: Number(id), deck_id: 1, state }))
  )
  const results = shallowRef(Object.keys(card_states).map((id) => ({ card_id: Number(id) })))
  const onChange = vi.fn()
  const ledger = useReviewLedger({ cards, results, onChange })
  return { ledger, cards, results, onChange }
}

function stateOf(cards, id) {
  return cards.value.find((c) => c.id === id).state
}

beforeEach(() => {
  saveMock.mockReset().mockResolvedValue('saved')
  mockNotice.error.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('persist', () => {
  test('hands the vars to the saver', async () => {
    const { ledger } = makeLedger()

    await ledger.persist(1, VARS)

    expect(saveMock).toHaveBeenCalledWith(VARS)
  })

  test('a confirmed save marks the pending card saved and reports the change', async () => {
    const { ledger, cards, onChange } = makeLedger()

    await ledger.persist(1, VARS)

    expect(stateOf(cards, 1)).toBe('saved')
    expect(onChange).toHaveBeenCalledOnce()
  })

  test('a failed save marks the card failed and drops it from the results', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { ledger, cards, results } = makeLedger()

    await ledger.persist(1, VARS)

    expect(stateOf(cards, 1)).toBe('failed')
    expect(results.value.map((r) => r.card_id)).toEqual([2])
  })

  test('a failed save shows a non-blocking notice with no reload action', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { ledger } = makeLedger()

    await ledger.persist(1, VARS)

    expect(mockNotice.error).toHaveBeenCalledWith('study-session.review-save-error', {
      subMessage: 'study-session.review-save-error-sub'
    })
    const [, options] = mockNotice.error.mock.calls[0]
    expect(options.variant).toBeUndefined()
    expect(options.actions).toBeUndefined()
  })

  test('a late outcome for a card that is no longer pending is ignored', async () => {
    saveMock.mockResolvedValueOnce('failed')
    const { ledger, cards, onChange } = makeLedger({ 1: 'failed' })

    await ledger.persist(1, VARS)

    expect(stateOf(cards, 1)).toBe('failed')
    expect(onChange).not.toHaveBeenCalled()
    expect(mockNotice.error).not.toHaveBeenCalled()
  })
})

describe('hasInFlight', () => {
  test('is true while a save is unsettled and false once it settles', async () => {
    let resolveSave
    saveMock.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { ledger } = makeLedger()

    expect(ledger.hasInFlight()).toBe(false)

    const pending = ledger.persist(1, VARS)

    expect(ledger.hasInFlight()).toBe(true)

    resolveSave('saved')
    await pending
    await Promise.resolve()

    expect(ledger.hasInFlight()).toBe(false)
  })
})

describe('settle', () => {
  test('resolves once every in-flight save settles, before the timeout', async () => {
    vi.useFakeTimers()
    let resolveSave
    saveMock.mockReturnValueOnce(new Promise((resolve) => (resolveSave = resolve)))
    const { ledger, cards } = makeLedger()
    void ledger.persist(1, VARS)
    const settled = vi.fn()

    void ledger.settle(1000).then(settled)
    resolveSave('saved')
    await vi.advanceTimersByTimeAsync(0)

    expect(settled).toHaveBeenCalled()
    expect(stateOf(cards, 1)).toBe('saved')
  })

  test('resolves at the timeout when a save never settles', async () => {
    vi.useFakeTimers()
    saveMock.mockReturnValueOnce(new Promise(() => {}))
    const { ledger } = makeLedger()
    void ledger.persist(1, VARS)
    const settled = vi.fn()

    void ledger.settle(1000).then(settled)
    await vi.advanceTimersByTimeAsync(999)

    expect(settled).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)

    expect(settled).toHaveBeenCalled()
  })
})

describe('failPending', () => {
  test('fails every still-pending card and leaves the rest alone', () => {
    const { ledger, cards, results } = makeLedger({ 1: 'pending', 2: 'saved', 3: 'unreviewed' })

    ledger.failPending()

    expect(cards.value.map((c) => c.state)).toEqual(['failed', 'saved', 'unreviewed'])
    expect(results.value.map((r) => r.card_id)).toEqual([2, 3])
    expect(mockNotice.error).toHaveBeenCalledOnce()
  })
})

describe('durableResults', () => {
  test('keeps only the results of cards whose save confirmed', () => {
    const { ledger } = makeLedger({ 1: 'saved', 2: 'pending', 3: 'failed' })

    expect(ledger.durableResults().map((r) => r.card_id)).toEqual([1])
  })

  test('reads card state fresh on every call', () => {
    const { ledger, cards } = makeLedger({ 1: 'pending' })

    expect(ledger.durableResults()).toEqual([])

    cards.value[0].state = 'saved'

    expect(ledger.durableResults().map((r) => r.card_id)).toEqual([1])
  })
})
