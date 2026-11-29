import { createEmptyCard } from 'ts-fsrs'
import {
  drop,
  type SessionEffect,
  type SessionRecord,
  type SessionStep,
  type Transition
} from './session-record'

export type StudySession = {
  status: 'live'
  record: SessionRecord
  cards: ReadonlyMap<number, Card>
}

export type SessionEvent =
  | { type: 'card-edited'; card_id: number; values: Partial<Card> }
  | { type: 'card-removed'; card_id: number }

export type SessionTransition = {
  state: StudySession
  effects: SessionEffect[]
}

export function contentOf(cards: readonly Card[], at: Date): ReadonlyMap<number, Card> {
  const entries = cards.map((card): [number, Card] => [card.id, withReview(card, at)])

  return new Map(entries)
}

export function liveSession(
  { record, effects }: Transition,
  cards: ReadonlyMap<number, Card>
): SessionTransition {
  return { state: { status: 'live', record, cards }, effects }
}

export function stepSession(state: StudySession, step: SessionStep): SessionTransition {
  const { record, effects } = step(state.record)

  if (record === state.record) return { state, effects }

  return { state: { ...state, record }, effects }
}

export function reduce(state: StudySession, event: SessionEvent): SessionTransition {
  if (event.type === 'card-removed')
    return stepSession(state, (record) => drop(record, event.card_id))

  return { state: editCard(state, event.card_id, event.values), effects: [] }
}

function editCard(state: StudySession, card_id: number, values: Partial<Card>): StudySession {
  const card = state.cards.get(card_id)

  if (!card) return state

  const cards = new Map(state.cards)
  cards.set(card_id, { ...card, ...values })

  return { ...state, cards }
}

function withReview(card: Card, at: Date): Card {
  const review = card.review ?? (createEmptyCard(at) as Review)

  return { ...card, review }
}
