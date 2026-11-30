import { describe, test, expect } from 'vite-plus/test'
import { answerRequests, promptStep } from '@/views/study-session/session-prompts'
import {
  categoryPosition as category,
  liveSession,
  studyEntry
} from '@tests/fixtures/study-session'

const QUEUE = [1, 2, 3]
const SERVED = QUEUE.map((card_id) => studyEntry(card_id))

const selecting = (selected) => ({ kind: 'selecting', selected })

const STUDYING = liveSession({ queue: QUEUE })
const SUMMARY = liveSession({ phase: 'summary', queue: QUEUE, entries: SERVED })

function mixedDecks() {
  return liveSession({ phase: 'summary', queue: QUEUE, entries: SERVED, deckOf: (id) => id })
}

const STUDY_POSITION = { phase: 'study', stage: 'studying', overlay: null }

function stateAt(session, position = STUDY_POSITION) {
  return { session, position }
}

function deleteOf({ session, position }, target) {
  return promptStep(session, position, { kind: 'delete-cards', target })
}

describe('promptStep — delete-cards', () => {
  test('the active target asks to confirm the active card', () => {
    const state = stateAt(STUDYING)

    const effects = deleteOf(state, { kind: 'active' })

    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [1] }])
  })

  test('the selected target asks to confirm the selected category cards', () => {
    const state = stateAt(SUMMARY, category(selecting([3, 1])))

    const effects = deleteOf(state, { kind: 'selected' })

    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [1, 3] }])
  })

  test('the card target asks to confirm just that category card', () => {
    const state = stateAt(SUMMARY, category())

    const effects = deleteOf(state, { kind: 'card', card_id: 2 })

    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [2] }])
  })

  test('a card target off the open category asks nothing', () => {
    const state = stateAt(SUMMARY, category())

    const effects = deleteOf(state, { kind: 'card', card_id: 99 })

    expect(effects).toEqual([])
  })

  test('an empty selection asks nothing', () => {
    const state = stateAt(SUMMARY, category(selecting([])))

    const effects = deleteOf(state, { kind: 'selected' })

    expect(effects).toEqual([])
  })

  test('the selected target outside a category asks nothing', () => {
    const state = stateAt(STUDYING)

    const effects = deleteOf(state, { kind: 'selected' })

    expect(effects).toEqual([])
  })
})

describe('promptStep — move-cards', () => {
  function moveOf({ session, position }, target) {
    return promptStep(session, position, { kind: 'move-cards', target })
  }

  test('the active target asks for a move target with its deck as the current deck', () => {
    const state = stateAt(STUDYING)

    const effects = moveOf(state, { kind: 'active' })

    expect(effects).toEqual([
      {
        kind: 'pick-move-target',
        cards: [expect.objectContaining({ id: 1, deck_id: 1 })],
        source_deck_ids: [1],
        current_deck_id: 1
      }
    ])
  })

  test('a selection spanning several decks has every source deck and no current deck', () => {
    const state = stateAt(mixedDecks(), category(selecting([1, 2])))

    const effects = moveOf(state, { kind: 'selected' })

    expect(effects).toEqual([
      expect.objectContaining({ source_deck_ids: [1, 2], current_deck_id: undefined })
    ])
  })

  test('the card target asks for a move target for just that category card', () => {
    const state = stateAt(SUMMARY, category())

    const effects = moveOf(state, { kind: 'card', card_id: 2 })

    expect(effects[0].cards.map((card) => card.id)).toEqual([2])
  })

  test('an empty selection asks nothing', () => {
    const state = stateAt(SUMMARY, category(selecting([])))

    const effects = moveOf(state, { kind: 'selected' })

    expect(effects).toEqual([])
  })
})

describe('answerRequests — cards-moved', () => {
  test('drops only the cards that left their deck', () => {
    const state = stateAt(mixedDecks(), category())

    const requests = answerRequests(state.session, {
      type: 'cards-moved',
      card_ids: [1, 2],
      deck_id: 2
    })

    expect(requests).toEqual([{ type: 'card-removed', card_id: 1 }])
  })
})

describe('answerRequests — delete-confirmed', () => {
  test('requests one delete of the confirmed cards', () => {
    const state = stateAt(SUMMARY, category())

    const requests = answerRequests(state.session, {
      type: 'delete-confirmed',
      card_ids: [1, 2]
    })

    expect(requests).toEqual([{ type: 'delete-requested', card_ids: [1, 2] }])
  })
})
