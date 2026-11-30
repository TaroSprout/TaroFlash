import { describe, test, expect } from 'vite-plus/test'
import { answerStep, promptStep } from '@/views/study-session/session-prompts'
import { presentFrom } from '@/views/study-session/session-presenter'

const NOW = new Date('2026-03-01T12:00:00Z')

const selecting = (selected) => ({ kind: 'selecting', selected })
const category = (mode = { kind: 'browsing' }) => ({
  phase: 'summary',
  view: { kind: 'category', category: 'correct', mode }
})

function entry(card_id) {
  const result = {
    card_id,
    deck_id: 1,
    is_new: false,
    passed: true,
    lapses: 0,
    before_interval: 1,
    after_interval: 2
  }

  return { card_id, result, review: {}, prior: {}, save: 'saved' }
}

function live(phase, entries = []) {
  const cards = new Map([1, 2, 3].map((id) => [id, { id, deck_id: 1 }]))
  const record = {
    session_id: 's1',
    deck_ids: [1],
    queue: [1, 2, 3],
    phase,
    entries,
    answers: [],
    sides: {}
  }

  return { status: 'live', record, cards, decks: [] }
}

const STUDYING = live('studying')
const SUMMARY = live('summary', [entry(1), entry(2), entry(3)])

function stateAt(session, position) {
  const state = presentFrom(session, NOW)

  return position ? { ...state, position } : state
}

function deleteOf(state, target) {
  return promptStep(state, { kind: 'delete-cards', target })
}

describe('promptStep — delete-cards', () => {
  test('the active target asks to confirm the active card', () => {
    const state = stateAt(STUDYING)

    const { state: next, effects } = deleteOf(state, { kind: 'active' })

    expect(next).toBe(state)
    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [1] }])
  })

  test('the selected target asks to confirm the selected category cards', () => {
    const state = stateAt(SUMMARY, category(selecting([3, 1])))

    const { effects } = deleteOf(state, { kind: 'selected' })

    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [1, 3] }])
  })

  test('the card target asks to confirm just that category card', () => {
    const state = stateAt(SUMMARY, category())

    const { effects } = deleteOf(state, { kind: 'card', card_id: 2 })

    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [2] }])
  })

  test('a card target off the open category asks nothing', () => {
    const state = stateAt(SUMMARY, category())

    const { effects } = deleteOf(state, { kind: 'card', card_id: 99 })

    expect(effects).toEqual([])
  })

  test('an empty selection asks nothing', () => {
    const state = stateAt(SUMMARY, category(selecting([])))

    const { effects } = deleteOf(state, { kind: 'selected' })

    expect(effects).toEqual([])
  })

  test('the selected target outside a category asks nothing', () => {
    const state = stateAt(STUDYING)

    const { effects } = deleteOf(state, { kind: 'selected' })

    expect(effects).toEqual([])
  })
})

describe('answerStep — delete-confirmed', () => {
  test('sends the confirmed cards to the engine as one delete-cards command', () => {
    const state = stateAt(SUMMARY, category())

    const { state: next, effects } = answerStep(state, {
      type: 'delete-confirmed',
      card_ids: [1, 2]
    })

    expect(next).toBe(state)
    expect(effects).toEqual([
      { kind: 'command', command: { type: 'delete-cards', card_ids: [1, 2] } }
    ])
  })
})
