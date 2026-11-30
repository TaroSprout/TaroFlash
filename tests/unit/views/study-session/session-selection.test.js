import { describe, test, expect } from 'vite-plus/test'
import { isSelectionIntent, selectionStep } from '@/views/study-session/session-selection'
import { presentFrom } from '@/views/study-session/session-presenter'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const BROWSING = { kind: 'browsing' }
const selecting = (selected) => ({ kind: 'selecting', selected })
const categoryView = (mode, category = 'correct') => ({ kind: 'category', category, mode })

const SESSION = liveSession({
  phase: 'summary',
  entries: [studyEntry(1), studyEntry(2), studyEntry(3, { is_new: true })],
  queue: [1, 2, 3]
})

function stepOn(view, intent) {
  const state = { ...presentFrom(SESSION, NOW), position: { phase: 'summary', view } }

  return selectionStep(state, intent)
}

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
  test('select-card from browsing starts selecting with that card', () => {
    const { state, effects } = stepOn(categoryView(BROWSING), { kind: 'select-card', card_id: 2 })

    expect(state.position.view.mode).toEqual(selecting([2]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('select-card toggles a card off again while selecting', () => {
    const { state, effects } = stepOn(categoryView(selecting([1, 2])), {
      kind: 'select-card',
      card_id: 1
    })

    expect(state.position.view.mode).toEqual(selecting([2]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-selecting from browsing starts with nothing selected', () => {
    const { state, effects } = stepOn(categoryView(BROWSING), { kind: 'toggle-selecting' })

    expect(state.position.view.mode).toEqual(selecting([]))
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
  })

  test('toggle-selecting while selecting returns to browsing with the deselect sound', () => {
    const { state, effects } = stepOn(categoryView(selecting([1])), { kind: 'toggle-selecting' })

    expect(state.position.view.mode).toEqual(BROWSING)
    expect(effects).toEqual([{ kind: 'sfx', id: 'ui.deselect' }])
  })

  test('toggle-select-all selects every category card, then clears them', () => {
    const all = stepOn(categoryView(selecting([1])), { kind: 'toggle-select-all' })
    const none = stepOn(categoryView(selecting([1, 2, 3])), { kind: 'toggle-select-all' })

    expect(all.state.position.view.mode).toEqual(selecting([1, 2, 3]))
    expect(none.state.position.view.mode).toEqual(selecting([]))
    expect(all.effects).toEqual([{ kind: 'sfx', id: 'ui.select' }])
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
    const result = selectionStep(state, { kind: 'toggle-selecting' })

    expect(result).toEqual({ state, effects: [] })
  })
})
