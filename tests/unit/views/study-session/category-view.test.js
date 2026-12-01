import { describe, test, expect } from 'vite-plus/test'
import {
  categoryCardsOf,
  categorySelectionOf,
  categoryViewOn
} from '@/views/study-session/category-view'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

const BROWSING = { kind: 'browsing' }
const selecting = (selected) => ({ kind: 'selecting', selected })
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
