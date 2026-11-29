import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { useSummarySelection } from '@/views/study-session/composables/summary-selection'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { emitSfxMock } = vi.hoisted(() => ({
  emitSfxMock: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: emitSfxMock
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', state: 'passed', ...overrides }
}

function makeResult(overrides = {}) {
  return {
    card_id: 1,
    deck_id: 10,
    is_new: false,
    before_interval: 10,
    after_interval: 20,
    lapses: 0,
    passed: true,
    ...overrides
  }
}

function makeSetup({ cards = [], results = [], category = null, thresholdFor = () => 8 } = {}) {
  const cards_ref = ref(cards)
  const results_ref = ref(results)
  const category_ref = ref(category)
  const is_selecting_ref = ref(false)
  const writes = {
    saving: ref(false),
    save: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue([]),
    move: vi.fn().mockResolvedValue([])
  }
  const openCategory = vi.fn()
  const enterSelection = vi.fn(() => {
    is_selecting_ref.value = true
  })
  const exitSelection = vi.fn(() => {
    is_selecting_ref.value = false
  })

  const result = useSummarySelection({
    cards: cards_ref,
    results: results_ref,
    category: category_ref,
    is_selecting: is_selecting_ref,
    editing_card_id: ref(null),
    thresholdFor,
    writes,
    openCategory,
    enterSelection,
    exitSelection
  })

  return {
    result,
    cards_ref,
    results_ref,
    category_ref,
    is_selecting_ref,
    writes,
    openCategory,
    enterSelection,
    exitSelection
  }
}

beforeEach(() => {
  emitSfxMock.mockReset()
})

// ── category_cards resolution ────────────────────────────────────────────────

describe('useSummarySelection — category_cards', () => {
  test('is empty when no category is open', () => {
    const { result } = makeSetup({ cards: [makeCard({ id: 1 })], results: [makeResult()] })
    expect(result.category_cards.value).toEqual([])
  })

  test('resolves to the cards backing the open category, non-correct category', () => {
    const cards = [makeCard({ id: 5 }), makeCard({ id: 6 })]
    const results = [
      makeResult({ card_id: 5, is_new: true }),
      makeResult({ card_id: 6, is_new: true })
    ]
    const { result } = makeSetup({ cards, results, category: 'new' })

    expect(result.category_cards.value.map((c) => c.id)).toEqual([5, 6])
  })

  test('the "correct" category includes both the correct and incorrect groups', () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = [
      makeResult({ card_id: 1, passed: true }),
      makeResult({ card_id: 2, passed: false })
    ]
    const { result } = makeSetup({ cards, results, category: 'correct' })

    expect(result.category_cards.value.map((c) => c.id).sort()).toEqual([1, 2])
  })

  test('silently drops a result whose card is absent from the session cards', () => {
    const cards = [makeCard({ id: 5 })]
    const results = [
      makeResult({ card_id: 5, is_new: true }),
      makeResult({ card_id: 999, is_new: true })
    ]
    const { result } = makeSetup({ cards, results, category: 'new' })

    expect(result.category_cards.value.map((c) => c.id)).toEqual([5])
  })
})

// ── selectAll — positive mode, no except_ids ───────────────────

describe('useSummarySelection — selectAll', () => {
  test('selects every currently loaded card on the open category page', () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 }), makeCard({ id: 3 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result } = makeSetup({ cards, results, category: 'new' })

    result.selectAll()

    expect(result.selection.selected_count.value).toBe(3)
    expect(result.selection.all_cards_selected.value).toBe(true)
  })

  test('does not switch into deck-wide select_all_mode — stays a positive id list', () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result } = makeSetup({ cards, results, category: 'new' })

    result.selectAll()

    expect(result.selection.select_all_mode.value).toBe(false)
    expect(result.selection.selected_card_ids.value).toEqual([1])
  })
})

// ── bulk delete/move resolve the selected cards from category_cards ─────────

describe('useSummarySelection — onDeleteSelected / onMoveSelected', () => {
  test('onDeleteSelected passes only the selected cards to deleteCards', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, writes } = makeSetup({ cards, results, category: 'new' })

    result.selection.selectCard(2)
    await result.onDeleteSelected()

    expect(writes.remove).toHaveBeenCalledWith([expect.objectContaining({ id: 2 })])
  })

  test('onMoveSelected passes only the selected cards to moveCards', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, writes } = makeSetup({ cards, results, category: 'new' })

    result.selection.selectCard(1)
    await result.onMoveSelected()

    expect(writes.move).toHaveBeenCalledWith([expect.objectContaining({ id: 1 })])
  })
})

// ── per-card delete/move (⋯ menu) ───────────────────────────────

describe('useSummarySelection — onDeleteCard / onMoveCard', () => {
  test('onDeleteCard(id) resolves the card from category_cards and deletes just it', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, writes } = makeSetup({ cards, results, category: 'new' })

    await result.onDeleteCard(2)

    expect(writes.remove).toHaveBeenCalledWith([expect.objectContaining({ id: 2 })])
  })

  test('onDeleteCard(id) is a no-op for an id not on the open category page', async () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result, writes } = makeSetup({ cards, results, category: 'new' })

    await result.onDeleteCard(999)

    expect(writes.remove).not.toHaveBeenCalled()
  })

  test('onMoveCard(id) resolves the card from category_cards and moves just it', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, writes } = makeSetup({ cards, results, category: 'new' })

    await result.onMoveCard(1)

    expect(writes.move).toHaveBeenCalledWith([expect.objectContaining({ id: 1 })])
  })
})

// ── removed cards leave the selection ──────────────

describe('useSummarySelection — removed cards are deselected', () => {
  test('a card removed via bulk delete is deselected', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 }), makeCard({ id: 3 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, writes } = makeSetup({ cards, results, category: 'new' })
    writes.remove.mockResolvedValueOnce([cards[1]])

    result.selection.selectCard(2)
    await result.onDeleteSelected()

    expect(result.selection.isCardSelected(2)).toBe(false)
  })

  test('a card the move left in place stays selected', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, writes } = makeSetup({ cards, results, category: 'new' })
    writes.move.mockResolvedValueOnce([cards[0]])

    result.selection.selectCard(1)
    result.selection.selectCard(2)
    await result.onMoveSelected()

    expect(result.selection.isCardSelected(1)).toBe(false)
    expect(result.selection.isCardSelected(2)).toBe(true)
  })
})

describe('useSummarySelection — onEditUpdate', () => {
  test('saves the edited face against the card being edited', async () => {
    const card = makeCard({ id: 4 })
    const cards_ref = ref([card])
    const writes = { save: vi.fn().mockResolvedValue(undefined), remove: vi.fn(), move: vi.fn() }
    const result = useSummarySelection({
      cards: cards_ref,
      results: ref([]),
      category: ref(null),
      is_selecting: ref(false),
      editing_card_id: ref(4),
      thresholdFor: () => 8,
      writes,
      openCategory: vi.fn(),
      enterSelection: vi.fn(),
      exitSelection: vi.fn()
    })

    await result.onEditUpdate('back', 'World')

    expect(writes.save).toHaveBeenCalledWith(card, { back_text: 'World' })
  })
})

// ── onSelectCard: the single selection-entry seam ──────────────
// Mirrors deck-view's actions.ts onSelectCard — both entering selection and
// the sfx live here, centrally, so every entry point (card tap, item-options
// "select") gets the same behaviour for free.

describe('useSummarySelection — onSelectCard', () => {
  test('toggles the given card id and enters selection mode', () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, is_selecting_ref } = makeSetup({ cards, results, category: 'new' })

    result.onSelectCard(1)

    expect(is_selecting_ref.value).toBe(true)
    expect(result.selection.isCardSelected(1)).toBe(true)
  })

  test('emits the select sfx', () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result } = makeSetup({ cards, results, category: 'new' })

    result.onSelectCard(1)

    expect(emitSfxMock).toHaveBeenCalledWith('ui.select')
  })

  test('enters selection mode without toggling any card when id is omitted', () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result, is_selecting_ref } = makeSetup({ cards, results, category: 'new' })

    result.onSelectCard()

    expect(is_selecting_ref.value).toBe(true)
    expect(result.selection.selected_count.value).toBe(0)
    expect(emitSfxMock).toHaveBeenCalledWith('ui.select')
  })
})

describe('useSummarySelection — entering selection', () => {
  test('clears ids left over from an earlier selection', () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result } = makeSetup({ cards, results, category: 'new' })
    result.selection.selectCard(2)

    result.onSelectCard(1)

    expect(result.selection.selected_card_ids.value).toEqual([1])
  })

  test('a tap while already selecting keeps the existing selection', () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const results = cards.map((c) => makeResult({ card_id: c.id, is_new: true }))
    const { result, enterSelection } = makeSetup({ cards, results, category: 'new' })
    result.onSelectCard(1)

    result.onSelectCard(2)

    expect(result.selection.selected_card_ids.value).toEqual([1, 2])
    expect(enterSelection).toHaveBeenCalledOnce()
  })
})

describe('useSummarySelection — toggleSelecting', () => {
  test('enters selection with the ui.select sfx and a cleared selection', () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result, enterSelection } = makeSetup({ cards, results, category: 'new' })
    result.selection.selectCard(1)

    result.toggleSelecting()

    expect(enterSelection).toHaveBeenCalledOnce()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.select')
    expect(result.selection.selected_count.value).toBe(0)
  })

  test('exits selection with the ui.deselect sfx while selecting', () => {
    const { result, is_selecting_ref, exitSelection, enterSelection } = makeSetup({
      category: 'new'
    })
    is_selecting_ref.value = true

    result.toggleSelecting()

    expect(exitSelection).toHaveBeenCalledOnce()
    expect(enterSelection).not.toHaveBeenCalled()
    expect(emitSfxMock).toHaveBeenCalledWith('ui.deselect')
    expect(emitSfxMock).not.toHaveBeenCalledWith('ui.select')
  })
})

describe('useSummarySelection — onOpenCategory', () => {
  test('opens a category that has cards', () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result, openCategory } = makeSetup({ cards, results })

    result.onOpenCategory('new')

    expect(openCategory).toHaveBeenCalledExactlyOnceWith('new')
  })

  test('refuses a category with no cards, staying on the stats', () => {
    const cards = [makeCard({ id: 1 })]
    const results = [makeResult({ card_id: 1, is_new: true })]
    const { result, openCategory } = makeSetup({ cards, results })

    result.onOpenCategory('stuck')

    expect(openCategory).not.toHaveBeenCalled()
  })

  test('refuses the correct category in a session with no results', () => {
    const { result, openCategory } = makeSetup()

    result.onOpenCategory('correct')

    expect(openCategory).not.toHaveBeenCalled()
  })

  test('refuses a category whose results have no matching session card', () => {
    const results = [makeResult({ card_id: 999, is_new: true })]
    const { result, openCategory } = makeSetup({ results })

    result.onOpenCategory('new')

    expect(openCategory).not.toHaveBeenCalled()
  })
})
