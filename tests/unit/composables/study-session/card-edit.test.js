import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { useCardEdit } from '@/views/study-session/composables/card-edit'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { saveCardMock } = vi.hoisted(() => ({
  saveCardMock: vi.fn().mockResolvedValue(undefined)
}))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

vi.mock('@/composables/card/mutations', () => ({
  useCardMutations: () => ({
    saveCard: saveCardMock,
    insertCard: vi.fn(),
    deleteCards: vi.fn(),
    moveCards: vi.fn(),
    setCardImage: vi.fn(),
    deleteCardImage: vi.fn()
  })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', ...overrides }
}

function makeSetup({ card = makeCard(), deck_id = () => 10, dispatch = vi.fn() } = {}) {
  const active_card = ref(card ? { ...card, state: 'unreviewed', preview: undefined } : undefined)
  const result = useCardEdit(active_card, deck_id, dispatch)
  return { result, active_card, dispatch }
}

beforeEach(() => {
  saveCardMock.mockReset().mockResolvedValue(undefined)
  mockNotice.error.mockReset()
})

// ── saving flag ───────────────────────────────────────────────────────────────

describe('useCardEdit — saving flag', () => {
  test('saving is false initially', () => {
    const { result } = makeSetup()
    expect(result.saving.value).toBe(false)
  })

  test('saving is true during the await', async () => {
    let resolve
    saveCardMock.mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    const { result } = makeSetup()

    const updatePromise = result.update('front', 'New text')
    expect(result.saving.value).toBe(true)

    resolve()
    await updatePromise
    expect(result.saving.value).toBe(false)
  })

  test('saving is false after update resolves', async () => {
    const { result } = makeSetup()
    await result.update('front', 'New text')
    expect(result.saving.value).toBe(false)
  })

  test('saving resets to false after a failed save (finally), instead of getting stuck', async () => {
    saveCardMock.mockRejectedValueOnce(new Error('boom'))
    const { result } = makeSetup()

    await result.update('front', 'New text')

    expect(result.saving.value).toBe(false)
  })

  test('shows an error notice when saveCard rejects', async () => {
    saveCardMock.mockRejectedValueOnce(new Error('boom'))
    const { result } = makeSetup()

    await result.update('front', 'New text')

    expect(mockNotice.error).toHaveBeenCalledWith('toast.error.card-save-failed')
  })
})

// ── update() routes through useCardMutations.saveCard ─────────────────────────

describe('useCardEdit — update() calls saveCard', () => {
  test('update(front, text) calls saveCard with front_text', async () => {
    const card = makeCard({ id: 42 })
    const { result } = makeSetup({ card, deck_id: () => 10 })

    await result.update('front', 'Hello')

    expect(saveCardMock).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }), {
      front_text: 'Hello'
    })
  })

  test('update(back, text) calls saveCard with back_text', async () => {
    const card = makeCard({ id: 42 })
    const { result } = makeSetup({ card })

    await result.update('back', 'World')

    expect(saveCardMock).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }), {
      back_text: 'World'
    })
  })

  test('update() is a no-op when active_card is undefined', async () => {
    const active_card = ref(undefined)
    const result = useCardEdit(active_card, () => 10, vi.fn())

    await result.update('front', 'noop')

    expect(saveCardMock).not.toHaveBeenCalled()
  })

  test('update() is a no-op when active_card has no id', async () => {
    const { result, dispatch } = makeSetup({ card: { ...makeCard(), id: undefined } })

    await result.update('front', 'noop')

    expect(saveCardMock).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('useCardEdit — update() patches the session card via a card-edited event', () => {
  test('dispatches card-edited with the card id and patched values after saveCard resolves', async () => {
    const card = makeCard({ id: 42 })
    const { result, dispatch } = makeSetup({ card })

    await result.update('front', 'Hello')

    expect(dispatch).toHaveBeenCalledWith({
      type: 'card-edited',
      card_id: 42,
      values: { front_text: 'Hello' }
    })
  })

  test('dispatches card-edited with back_text values', async () => {
    const card = makeCard({ id: 42 })
    const { result, dispatch } = makeSetup({ card })

    await result.update('back', 'World')

    expect(dispatch).toHaveBeenCalledWith({
      type: 'card-edited',
      card_id: 42,
      values: { back_text: 'World' }
    })
  })
})
