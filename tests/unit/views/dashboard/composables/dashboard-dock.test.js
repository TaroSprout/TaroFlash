import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'

const { mockUseDockDeclaration, mockStart, mockCreateNewDeck, creatingDeck } = vi.hoisted(() => ({
  mockUseDockDeclaration: vi.fn(),
  mockStart: vi.fn(),
  mockCreateNewDeck: vi.fn(),
  creatingDeck: { value: false }
}))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

vi.mock('@/composables/dock/declarations', () => ({
  useDockDeclaration: mockUseDockDeclaration
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockStart
}))

vi.mock('@/views/dashboard/composables/new-deck-action', () => ({
  useNewDeckAction: () => ({ creating_deck: creatingDeck, createNewDeck: mockCreateNewDeck })
}))

import { slotOfKind } from '@tests/helpers/dock-slots'
import { useDashboardDock } from '@/views/dashboard/composables/dashboard-dock'

function declare({
  due_decks = [{ id: 1, due_count: 2 }],
  has_decks = true,
  editing_decks = false,
  loading = false,
  enterEditDecks = vi.fn()
} = {}) {
  useDashboardDock({
    due_decks: ref(due_decks),
    has_decks: ref(has_decks),
    editing_decks: ref(editing_decks),
    loading: ref(loading),
    enterEditDecks
  })

  return mockUseDockDeclaration.mock.calls.at(-1)[0]()
}

beforeEach(() => {
  mockUseDockDeclaration.mockClear()
  mockStart.mockClear()
  mockCreateNewDeck.mockClear()
  creatingDeck.value = false
})

describe('useDashboardDock', () => {
  test('lays out the phone, the main key and More on the bottom dock and the main key and More on the side dock', () => {
    const declaration = declare()

    expect(declaration.bottom_dock.map((slot) => slot.kind)).toEqual(['taro-phone', 'key', 'more'])
    expect(declaration.side_dock.top).toEqual([])
    expect(declaration.side_dock.foot.map((slot) => slot.kind)).toEqual(['key', 'more'])
  })

  test('pressing the main key starts a study session with the due decks', () => {
    const declaration = declare({
      due_decks: [
        { id: 4, due_count: 1 },
        { id: 9, due_count: 3 }
      ]
    })

    slotOfKind(declaration.bottom_dock, 'key').key.onPress()

    expect(mockStart).toHaveBeenCalledWith('study-session', { deck_ids: [4, 9] })
  })

  test('the bottom study badge is the total due count', () => {
    const declaration = declare({
      due_decks: [
        { id: 4, due_count: 1 },
        { id: 9, due_count: 3 }
      ]
    })
    const { key } = slotOfKind(declaration.bottom_dock, 'key')

    expect(key.badge).toBe(4)
    expect(key.disabled).toBe(false)
  })

  test('the bottom study badge is absent and the key disabled with nothing due', () => {
    const declaration = declare({ due_decks: [{ id: 1, due_count: 0 }] })
    const { key } = slotOfKind(declaration.bottom_dock, 'key')

    expect(key.badge).toBeUndefined()
    expect(key.disabled).toBe(true)
  })

  test('the side study badge shows the due count even when it is zero', () => {
    const declaration = declare({ due_decks: [{ id: 1, due_count: 0 }] })

    expect(slotOfKind(declaration.side_dock.foot, 'key').key.badge).toBe(0)
  })

  test('with no decks the main key is New Deck and creates one', () => {
    const declaration = declare({ due_decks: [], has_decks: false })
    const { key } = slotOfKind(declaration.bottom_dock, 'key')

    key.onPress()

    expect(key.icon).toBe('card-add')
    expect(key.disabled).toBe(false)
    expect(mockCreateNewDeck).toHaveBeenCalledOnce()
    expect(mockStart).not.toHaveBeenCalled()
  })

  test('the New Deck main key disables while a deck is being created', () => {
    creatingDeck.value = true
    const declaration = declare({ due_decks: [], has_decks: false })

    expect(slotOfKind(declaration.side_dock.foot, 'key').key.disabled).toBe(true)
  })

  test('while loading the main key is the disabled, loading study key even with no decks', () => {
    const declaration = declare({ due_decks: [], has_decks: false, loading: true })
    const { key } = slotOfKind(declaration.bottom_dock, 'key')

    expect(key.icon).toBe('book-flip-page')
    expect(key.loading).toBe(true)
    expect(key.disabled).toBe(true)
  })

  test('the More menu lists New Deck then Edit Decks, each doing its action', () => {
    const enterEditDecks = vi.fn()
    const declaration = declare({ enterEditDecks })
    const [new_deck, edit_decks] = slotOfKind(declaration.bottom_dock, 'more').items

    new_deck.onPick()
    edit_decks.onPick()

    expect(mockCreateNewDeck).toHaveBeenCalledOnce()
    expect(enterEditDecks).toHaveBeenCalledOnce()
  })

  test('New Deck in More disables while creating', () => {
    creatingDeck.value = true
    const declaration = declare()

    expect(slotOfKind(declaration.bottom_dock, 'more').items[0].disabled).toBe(true)
  })

  test('New Deck in More disables while editing decks', () => {
    const declaration = declare({ editing_decks: true })

    expect(slotOfKind(declaration.bottom_dock, 'more').items[0].disabled).toBe(true)
  })

  test('Edit Decks in More disables when there are no decks', () => {
    const declaration = declare({ has_decks: false, due_decks: [] })

    expect(slotOfKind(declaration.bottom_dock, 'more').items[1].disabled).toBe(true)
  })

  test('both More items are enabled with decks, idle and not editing', () => {
    const declaration = declare()

    expect(slotOfKind(declaration.bottom_dock, 'more').items.map((item) => item.disabled)).toEqual([
      false,
      false
    ])
  })
})
