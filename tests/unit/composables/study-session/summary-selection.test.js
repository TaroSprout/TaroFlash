import { describe, test, expect, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { useSummarySelection } from '@/views/study-session/composables/summary-selection'

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', state: 'passed', ...overrides }
}

function makeSetup({ cards = [], selected = [], editing_card_id = null } = {}) {
  const writes = {
    save: vi.fn().mockResolvedValue(undefined),
    remove: vi.fn().mockResolvedValue([]),
    move: vi.fn().mockResolvedValue([])
  }

  const result = useSummarySelection({
    cards: ref(cards),
    category_cards: ref(cards),
    selected_ids: ref(selected),
    editing_card_id: ref(editing_card_id),
    writes
  })

  return { result, writes }
}

describe('useSummarySelection — onDeleteSelected / onMoveSelected', () => {
  test('onDeleteSelected passes only the selected cards to deleteCards', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const { result, writes } = makeSetup({ cards, selected: [2] })

    await result.onDeleteSelected()

    expect(writes.remove).toHaveBeenCalledWith([expect.objectContaining({ id: 2 })])
  })

  test('onMoveSelected passes only the selected cards to moveCards', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const { result, writes } = makeSetup({ cards, selected: [1] })

    await result.onMoveSelected()

    expect(writes.move).toHaveBeenCalledWith([expect.objectContaining({ id: 1 })])
  })
})

describe('useSummarySelection — onDeleteCard / onMoveCard', () => {
  test('onDeleteCard(id) resolves the card from category_cards and deletes just it', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const { result, writes } = makeSetup({ cards })

    await result.onDeleteCard(2)

    expect(writes.remove).toHaveBeenCalledWith([expect.objectContaining({ id: 2 })])
  })

  test('onDeleteCard(id) deletes nothing for an id not on the open category page', async () => {
    const { result, writes } = makeSetup({ cards: [makeCard({ id: 1 })] })

    await result.onDeleteCard(999)

    expect(writes.remove).toHaveBeenCalledWith([])
  })

  test('onMoveCard(id) resolves the card from category_cards and moves just it', async () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const { result, writes } = makeSetup({ cards })

    await result.onMoveCard(1)

    expect(writes.move).toHaveBeenCalledWith([expect.objectContaining({ id: 1 })])
  })
})

describe('useSummarySelection — onEditUpdate', () => {
  test('saves the edited face against the card being edited', async () => {
    const card = makeCard({ id: 4 })
    const { result, writes } = makeSetup({ cards: [card], editing_card_id: 4 })

    await result.onEditUpdate('back', 'World')

    expect(writes.save).toHaveBeenCalledWith(card, { back_text: 'World' })
  })
})
