import { describe, test, expect } from 'vite-plus/test'
import { answerRequests, promptStep } from '@/views/study-session/machine/session-prompts'
import { liveSession, studyEntry } from '@tests/fixtures/study-session'

const QUEUE = [1, 2, 3]
const SERVED = QUEUE.map((card_id) => studyEntry(card_id))

const STUDYING = liveSession({ queue: QUEUE })
const SUMMARY = liveSession({ phase: 'summary', queue: QUEUE, entries: SERVED })

function mixedDecks() {
  return liveSession({ phase: 'summary', queue: QUEUE, entries: SERVED, deckOf: (id) => id })
}

describe('promptStep — delete-cards', () => {
  test('asks to confirm the active card', () => {
    const effects = promptStep(STUDYING, { kind: 'delete-cards' })

    expect(effects).toEqual([{ kind: 'confirm-delete', card_ids: [1] }])
  })

  test('asks nothing with no active card', () => {
    const effects = promptStep(SUMMARY, { kind: 'delete-cards' })

    expect(effects).toEqual([])
  })
})

describe('promptStep — move-cards', () => {
  test('asks for a move target with the active card deck as the current deck', () => {
    const effects = promptStep(STUDYING, { kind: 'move-cards' })

    expect(effects).toEqual([
      {
        kind: 'pick-move-target',
        cards: [expect.objectContaining({ id: 1, deck_id: 1 })],
        source_deck_ids: [1],
        current_deck_id: 1
      }
    ])
  })

  test('asks nothing with no active card', () => {
    const effects = promptStep(SUMMARY, { kind: 'move-cards' })

    expect(effects).toEqual([])
  })
})

describe('answerRequests — cards-moved', () => {
  test('drops only the cards that left their deck', () => {
    const requests = answerRequests(mixedDecks(), {
      type: 'cards-moved',
      card_ids: [1, 2],
      deck_id: 2
    })

    expect(requests).toEqual([{ type: 'card-removed', card_id: 1 }])
  })
})

describe('answerRequests — delete-confirmed', () => {
  test('requests one delete of the confirmed cards', () => {
    const requests = answerRequests(SUMMARY, {
      type: 'delete-confirmed',
      card_ids: [1, 2]
    })

    expect(requests).toEqual([{ type: 'delete-requested', card_ids: [1, 2] }])
  })
})
