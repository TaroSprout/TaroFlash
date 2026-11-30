import { describe, test, expect } from 'vite-plus/test'
import {
  categoryCardsOf,
  categorySelectionOf,
  isSelectionIntent,
  pruneSelection,
  selectionStep
} from '@/views/study-session/session-category'
import { presentFrom } from '@/views/study-session/session-presenter'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const BROWSING = { kind: 'browsing' }
const selecting = (selected) => ({ kind: 'selecting', selected })
const categoryView = (mode, category = 'correct') => ({ kind: 'category', category, mode })

const SUMMARY = {
  phase: 'summary',
  entries: [studyEntry(1), studyEntry(2), studyEntry(3, { is_new: true })]
}

const SESSION = liveSession({ ...SUMMARY, queue: [1, 2, 3] })

function stepOn(view, intent) {
  const state = { ...presentFrom(SESSION, NOW), position: { phase: 'summary', view } }

  return selectionStep(state, view, intent)
}

describe('categoryCardsOf', () => {
  test('lists the session cards in the category', () => {
    const ids = categoryCardsOf(SESSION, 'new').map((card) => card.id)

    expect(ids).toEqual([3])
  })

  test('drops cards no longer in the session', () => {
    const ids = categoryCardsOf(liveSession({ ...SUMMARY, queue: [1, 3] }), 'correct').map(
      (card) => card.id
    )

    expect(ids).toEqual([1, 3])
  })

  test('is empty before the session is live', () => {
    expect(
      categoryCardsOf({ status: 'loading', deck_ids: [1], attempt: 1, decks: [] }, 'new')
    ).toEqual([])
  })
})

describe('pruneSelection', () => {
  const cards = [{ id: 1 }, { id: 3 }]

  test('drops selected ids that left the category', () => {
    expect(pruneSelection(selecting([1, 2]), cards)).toEqual(selecting([1]))
  })

  test('returns the same mode when nothing left', () => {
    const mode = selecting([1, 3])

    expect(pruneSelection(mode, cards)).toBe(mode)
  })

  test('leaves a non-selecting mode alone', () => {
    expect(pruneSelection(BROWSING, cards)).toBe(BROWSING)
  })
})

describe('categorySelectionOf', () => {
  test('reads nothing outside a category', () => {
    expect(categorySelectionOf(SESSION, null)).toEqual({
      category_cards: [],
      selected_ids: [],
      selected_count: 0,
      all_selected: false
    })
  })

  test('counts the selection and whether it covers the category', () => {
    const some = categorySelectionOf(SESSION, categoryView(selecting([1])))
    const all = categorySelectionOf(SESSION, categoryView(selecting([1, 2, 3])))

    expect(some.category_cards.map((card) => card.id)).toEqual([1, 2, 3])
    expect([some.selected_count, some.all_selected]).toEqual([1, false])
    expect([all.selected_count, all.all_selected]).toEqual([3, true])
  })
})

describe('isSelectionIntent', () => {
  test.each([
    [{ kind: 'select-card', card_id: 1 }, true],
    [{ kind: 'toggle-selecting' }, true],
    [{ kind: 'toggle-select-all' }, true],
    [{ kind: 'close-category' }, false]
  ])('%o → %s', (intent, expected) => {
    expect(isSelectionIntent(intent)).toBe(expected)
  })
})

describe('selectionStep', () => {
  test('select-card toggles a card off again while selecting', () => {
    const { state, effects } = stepOn(categoryView(selecting([1, 2])), {
      kind: 'select-card',
      card_id: 1
    })

    expect(state.position.view.mode).toEqual(selecting([2]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-selecting from browsing starts with nothing selected', () => {
    const { state } = stepOn(categoryView(BROWSING), { kind: 'toggle-selecting' })

    expect(state.position.view.mode).toEqual(selecting([]))
  })

  test('toggle-select-all only applies while selecting', () => {
    const view = categoryView(BROWSING)
    const result = stepOn(view, { kind: 'toggle-select-all' })

    expect(result.state.position.view).toBe(view)
    expect(result.effects).toEqual([])
  })

  test.each([
    [{ kind: 'select-card', card_id: 1 }],
    [{ kind: 'toggle-selecting' }],
    [{ kind: 'toggle-select-all' }]
  ])('%o does nothing while a summary card is being edited', (intent) => {
    const view = categoryView({ kind: 'editing', card_id: 1, side: 'front' })
    const result = stepOn(view, intent)

    expect(result.state.position.view).toBe(view)
    expect(result.effects).toEqual([])
  })

  test('does nothing outside a category', () => {
    const state = presentFrom(SESSION, NOW)
    const result = selectionStep(state, null, { kind: 'toggle-selecting' })

    expect(result).toEqual({ state, effects: [] })
  })
})
