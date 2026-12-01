import { describe, test, expect } from 'vite-plus/test'
import {
  categoryCardsOf,
  categorySelectionOf,
  categoryStep,
  categoryViewOn,
  isCategoryIntent,
  stopEditing
} from '@/views/study-session/category-view'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

const BROWSING = { kind: 'browsing' }
const selecting = (selected) => ({ kind: 'selecting', selected })
const editing = (side = 'front') => ({ kind: 'editing', card_id: 1, side })
const categoryView = (mode, category = 'correct') => ({ kind: 'category', category, mode })

const SUMMARY = {
  phase: 'summary',
  entries: [studyEntry(1), studyEntry(2), studyEntry(3, { is_new: true })]
}

const SESSION = liveSession({ ...SUMMARY, queue: [1, 2, 3] })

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

describe('categoryViewOn', () => {
  const PRUNED = liveSession({ ...SUMMARY, queue: [1, 3] })

  test('drops selected ids that left the category', () => {
    const view = categoryView(selecting([1, 2]))

    expect(categoryViewOn(view, { session: PRUNED })).toEqual(categoryView(selecting([1])))
  })

  test('returns the same view when nothing left', () => {
    const view = categoryView(selecting([1, 3]))

    expect(categoryViewOn(view, { session: PRUNED })).toBe(view)
  })

  test('leaves a non-selecting view alone', () => {
    const view = categoryView(BROWSING)

    expect(categoryViewOn(view, { session: PRUNED })).toBe(view)
  })

  test('drops the view once its category is empty', () => {
    const view = categoryView(BROWSING, 'new')
    const session = liveSession({ ...SUMMARY, queue: [1, 2] })

    expect(categoryViewOn(view, { session })).toBeNull()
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

describe('all_selected', () => {
  test.each([
    [[1, 2, 3], true],
    [[1], false],
    [[], false]
  ])('selected %o → %s', (selected, expected) => {
    expect(categorySelectionOf(SESSION, categoryView(selecting(selected))).all_selected).toBe(
      expected
    )
  })

  test('is false for a category with no cards', () => {
    const session = liveSession({ ...SUMMARY, queue: [] })

    expect(categorySelectionOf(session, categoryView(selecting([]))).all_selected).toBe(false)
  })
})

describe('isCategoryIntent', () => {
  test.each([
    [{ kind: 'select-card', card_id: 1 }, true],
    [{ kind: 'toggle-selecting' }, true],
    [{ kind: 'toggle-select-all' }, true],
    [{ kind: 'summary-edit', card_id: 1 }, true],
    [{ kind: 'flip' }, false],
    [{ kind: 'close-category' }, false]
  ])('%o → %s', (intent, expected) => {
    expect(isCategoryIntent(intent)).toBe(expected)
  })
})

describe('categoryStep', () => {
  function stepOn(view, action) {
    const { state, effects } = categoryStep(view, SESSION, action)

    return { view: state, effects }
  }

  test('select-card from browsing starts selecting with that card', () => {
    const { view, effects } = stepOn(categoryView(BROWSING), { kind: 'select-card', card_id: 2 })

    expect(view.mode).toEqual(selecting([2]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('select-card adds a card while selecting', () => {
    const { view } = stepOn(categoryView(selecting([1])), { kind: 'select-card', card_id: 4 })

    expect(view.mode).toEqual(selecting([1, 4]))
  })

  test('select-card toggles a card off again while selecting', () => {
    const { view, effects } = stepOn(categoryView(selecting([1, 2])), {
      kind: 'select-card',
      card_id: 1
    })

    expect(view.mode).toEqual(selecting([2]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-selecting from browsing starts with nothing selected', () => {
    const { view, effects } = stepOn(categoryView(BROWSING), { kind: 'toggle-selecting' })

    expect(view.mode).toEqual(selecting([]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-selecting while selecting returns to browsing with the deselect sound', () => {
    const { view, effects } = stepOn(categoryView(selecting([1])), { kind: 'toggle-selecting' })

    expect(view.mode).toEqual(BROWSING)
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.deselect' }])
  })

  test('toggle-select-all selects every category card, then clears them', () => {
    const all = stepOn(categoryView(selecting([1])), { kind: 'toggle-select-all' })
    const none = stepOn(categoryView(selecting([1, 2, 3])), { kind: 'toggle-select-all' })

    expect(all.view.mode).toEqual(selecting([1, 2, 3]))
    expect(none.view.mode).toEqual(selecting([]))
    expect(all.effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-select-all only applies while selecting', () => {
    const view = categoryView(BROWSING)
    const result = stepOn(view, { kind: 'toggle-select-all' })

    expect(result.view).toBe(view)
    expect(result.effects).toEqual([])
  })

  test.each([
    [{ kind: 'select-card', card_id: 1 }],
    [{ kind: 'toggle-selecting' }],
    [{ kind: 'toggle-select-all' }]
  ])('%o does nothing while a summary card is being edited', (intent) => {
    const view = categoryView(editing())
    const result = stepOn(view, intent)

    expect(result.view).toBe(view)
    expect(result.effects).toEqual([])
  })

  test('summary-edit from browsing opens the editor on that card, silently', () => {
    const { view, effects } = stepOn(categoryView(BROWSING), { kind: 'summary-edit', card_id: 3 })

    expect(view.mode).toEqual({ kind: 'editing', card_id: 3, side: 'front' })
    expect(effects).toEqual([])
  })

  test.each([[selecting([1])], [editing()]])('summary-edit does nothing from %o', (mode) => {
    const view = categoryView(mode)
    const result = stepOn(view, { kind: 'summary-edit', card_id: 3 })

    expect(result.view).toBe(view)
    expect(result.effects).toEqual([])
  })

  test.each([
    ['front', 'back', 'card.flip-away'],
    ['back', 'front', 'card.flip-back']
  ])('flip-editor turns the editor from %s to %s', (from, to, sfx) => {
    const { view, effects } = stepOn(categoryView(editing(from)), { kind: 'flip-editor' })

    expect(view.mode).toEqual(editing(to))
    expect(effects).toEqual([{ kind: 'sfx', id: sfx }])
  })

  test.each([[BROWSING], [selecting([1])]])('flip-editor does nothing from %o', (mode) => {
    const view = categoryView(mode)
    const result = stepOn(view, { kind: 'flip-editor' })

    expect(result.view).toBe(view)
    expect(result.effects).toEqual([])
  })
})

describe('stopEditing', () => {
  test('returns an editing view to browsing', () => {
    expect(stopEditing(categoryView(editing()))).toEqual(categoryView(BROWSING))
  })

  test.each([[BROWSING], [selecting([1])]])('leaves %o alone', (mode) => {
    const view = categoryView(mode)

    expect(stopEditing(view)).toBe(view)
  })
})
