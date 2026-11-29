import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { useSummaryCardEdit } from '@/views/study-session/composables/summary-card-edit'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { saveCardMock, capturedDeckIdGetter } = vi.hoisted(() => ({
  saveCardMock: vi.fn().mockResolvedValue(undefined),
  capturedDeckIdGetter: { current: null }
}))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

vi.mock('@/composables/card', () => ({
  useCardMutations: (deck_id) => {
    capturedDeckIdGetter.current = deck_id
    return {
      saveCard: saveCardMock,
      insertCard: vi.fn(),
      deleteCards: vi.fn(),
      moveCards: vi.fn(),
      setCardImage: vi.fn(),
      deleteCardImage: vi.fn()
    }
  }
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', state: 'unreviewed', ...overrides }
}

function makeSetup(cards = [makeCard()], dispatch = vi.fn()) {
  const cards_ref = ref(cards)
  const editing_id = ref(null)
  const result = useSummaryCardEdit(cards_ref, editing_id, dispatch)
  return { result, cards_ref, editing_id, dispatch }
}

beforeEach(() => {
  saveCardMock.mockReset().mockResolvedValue(undefined)
  mockNotice.error.mockReset()
  capturedDeckIdGetter.current = null
})

describe('useSummaryCardEdit — editing_card', () => {
  test('editing_card is undefined while no card id is being edited', () => {
    const { result } = makeSetup()
    expect(result.editing_card.value).toBeUndefined()
  })

  test('resolves editing_card from the cards list by the editing id', () => {
    const card = makeCard({ id: 42 })
    const { result, editing_id } = makeSetup([card])

    editing_id.value = 42

    expect(result.editing_card.value).toEqual(card)
  })

  test('an editing id not in the list resolves editing_card to undefined', () => {
    const { result, editing_id } = makeSetup([makeCard({ id: 1 })])

    editing_id.value = 999

    expect(result.editing_card.value).toBeUndefined()
  })

  test('clearing the editing id resolves editing_card to undefined', () => {
    const { result, editing_id } = makeSetup([makeCard({ id: 42 })])
    editing_id.value = 42

    editing_id.value = null

    expect(result.editing_card.value).toBeUndefined()
  })

  test('editing_card tracks the cards list reactively — a card dropped from the list resolves to undefined', () => {
    const { result, cards_ref, editing_id } = makeSetup([makeCard({ id: 42 })])
    editing_id.value = 42
    expect(result.editing_card.value).toBeDefined()

    cards_ref.value = []

    expect(result.editing_card.value).toBeUndefined()
  })
})

// ── useCardMutations deck_id getter reads the editing card's OWN deck_id ────

describe('useSummaryCardEdit — mutations deck_id getter', () => {
  test('the deck_id getter passed to useCardMutations reads the currently-editing card own deck_id', () => {
    const { editing_id } = makeSetup([makeCard({ id: 42, deck_id: 77 })])
    editing_id.value = 42

    expect(capturedDeckIdGetter.current()).toBe(77)
  })

  test('the deck_id getter resolves undefined when nothing is being edited', () => {
    makeSetup([makeCard({ id: 42, deck_id: 77 })])

    expect(capturedDeckIdGetter.current()).toBeUndefined()
  })
})

// ── update() ──────────────────────────────────────────────────────────────────

describe('useSummaryCardEdit — update()', () => {
  test('is a no-op when nothing is being edited', async () => {
    const { result } = makeSetup()

    await result.update('front', 'noop')

    expect(saveCardMock).not.toHaveBeenCalled()
  })

  test('update(front, text) calls saveCard with front_text and patches via a card-edited event', async () => {
    const card = makeCard({ id: 42 })
    const { result, dispatch, editing_id } = makeSetup([card])
    editing_id.value = 42

    await result.update('front', 'Hello')

    expect(saveCardMock).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }), {
      front_text: 'Hello'
    })
    expect(dispatch).toHaveBeenCalledWith({
      type: 'card-edited',
      card_id: 42,
      values: { front_text: 'Hello' }
    })
  })

  test('update(back, text) calls saveCard with back_text', async () => {
    const card = makeCard({ id: 42 })
    const { result, dispatch, editing_id } = makeSetup([card])
    editing_id.value = 42

    await result.update('back', 'World')

    expect(dispatch).toHaveBeenCalledWith({
      type: 'card-edited',
      card_id: 42,
      values: { back_text: 'World' }
    })
  })

  test('saving is true during the await and false after', async () => {
    let resolve
    saveCardMock.mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    const { result, editing_id } = makeSetup([makeCard({ id: 42 })])
    editing_id.value = 42

    const update_promise = result.update('front', 'x')
    expect(result.saving.value).toBe(true)

    resolve()
    await update_promise
    expect(result.saving.value).toBe(false)
  })

  test('shows an error notice and resets saving on a rejected save', async () => {
    saveCardMock.mockRejectedValueOnce(new Error('boom'))
    const { result, dispatch, editing_id } = makeSetup([makeCard({ id: 42 })])
    editing_id.value = 42

    await result.update('front', 'x')

    expect(mockNotice.error).toHaveBeenCalledWith('toast.error.card-save-failed')
    expect(result.saving.value).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('useSummaryCardEdit — editor handle', () => {
  test('flipEditor reaches the registered editor handle', () => {
    const { result } = makeSetup()
    const handle = { flip: vi.fn() }
    result.registerEditor(handle)

    result.flipEditor()

    expect(handle.flip).toHaveBeenCalledOnce()
  })

  test('flipEditor is a no-op when no editor is registered', () => {
    const { result } = makeSetup()

    expect(() => result.flipEditor()).not.toThrow()
  })

  test('unregistering the editor handle clears it', () => {
    const { result } = makeSetup()
    const handle = { flip: vi.fn() }
    result.registerEditor(handle)

    result.unregisterEditor(handle)
    result.flipEditor()

    expect(handle.flip).not.toHaveBeenCalled()
  })

  test('unregistering a stale editor handle after a newer one registered leaves the newer handle intact', () => {
    const { result } = makeSetup()
    const old_handle = { flip: vi.fn() }
    const new_handle = { flip: vi.fn() }

    result.registerEditor(old_handle)
    result.registerEditor(new_handle)
    result.unregisterEditor(old_handle)
    result.flipEditor()

    expect(new_handle.flip).toHaveBeenCalledOnce()
    expect(old_handle.flip).not.toHaveBeenCalled()
  })
})
