import { createEmptyCard } from 'ts-fsrs'
import { restore, seed, start, type RolledSides, type Transition } from './session-record'
import { parseSnapshot, restoreInputOf } from './session-snapshot'
import type { SessionEvent, SessionTransition, StudySession } from './study-session'

type LoadingSession = Extract<StudySession, { status: 'loading' }>

type LoadEvent = Extract<SessionEvent, { attempt: number }>

export type QueueSeed = { session_id: string; cards: Card[]; sides: RolledSides }

export type BootEffect =
  | { kind: 'fetch-bootstrap'; attempt: number; deck_ids: number[] }
  | { kind: 'fetch-cards'; attempt: number; card_ids: number[]; roll_count: number }
  | { kind: 'notify-load-failed' }
  | { kind: 'clear-snapshot' }
  | { kind: 'exit' }

export type LiveSeed = {
  live: Transition
  cards: ReadonlyMap<number, Card>
  decks: readonly SessionDeck[]
}

export type BootTransition = SessionTransition | LiveSeed

export const UNOPENED: StudySession = { status: 'loading', deck_ids: [], attempt: 0, decks: [] }

const RELEASED: StudySession = { status: 'released' }

const NOTIFY_LOAD_FAILED: BootEffect = { kind: 'notify-load-failed' }
const CLEAR_SNAPSHOT: BootEffect = { kind: 'clear-snapshot' }
const EXIT: BootEffect = { kind: 'exit' }

export function release(): SessionTransition {
  return { state: RELEASED, effects: [CLEAR_SNAPSHOT, EXIT], facts: [] }
}

export function open(state: StudySession, deck_ids: number[], stored: unknown): SessionTransition {
  if (state !== UNOPENED) return unchanged(state)
  if (!deck_ids.length) return release()

  const opened: LoadingSession = { status: 'loading', deck_ids, attempt: 1, decks: [] }
  const snapshot = parseSnapshot(stored)
  const fetch = fetchBootstrap(opened)

  if (stored === undefined) return { state: opened, effects: [fetch], facts: [] }
  if (!snapshot || !isSameDeckSet(snapshot.deck_ids, deck_ids))
    return { state: opened, effects: [CLEAR_SNAPSHOT, fetch], facts: [] }

  return { state: { ...opened, pending_restore: snapshot }, effects: [fetch], facts: [] }
}

export function retry(state: StudySession): SessionTransition {
  if (state.status !== 'load-failed') return unchanged(state)

  const retrying: LoadingSession = { ...state, status: 'loading', attempt: state.attempt + 1 }

  return { state: retrying, effects: [fetchBootstrap(retrying)], facts: [] }
}

export function load(state: StudySession, event: LoadEvent): BootTransition {
  if (state.status !== 'loading' || state.attempt !== event.attempt) return unchanged(state)
  if (event.type === 'load-failed')
    return { state: { ...state, status: 'load-failed' }, effects: [NOTIFY_LOAD_FAILED], facts: [] }
  if (event.type === 'bootstrap-loaded') return bootstrapLoaded(state, event)

  return restoreLoaded(state, event.cards, event.rolls, event.at)
}

function fetchBootstrap({ attempt, deck_ids }: LoadingSession): BootEffect {
  return { kind: 'fetch-bootstrap', attempt, deck_ids }
}

function bootstrapLoaded(
  state: LoadingSession,
  { decks, draft, at }: Extract<SessionEvent, { type: 'bootstrap-loaded' }>
): BootTransition {
  const loaded: LoadingSession = { ...state, decks }
  const snapshot = loaded.pending_restore

  if (!snapshot) return seedLive(loaded, draft, at)
  if (!snapshot.queue.length) return restoreLoaded(loaded, [], [], at)

  const fetch: BootEffect = {
    kind: 'fetch-cards',
    attempt: loaded.attempt,
    card_ids: snapshot.queue,
    roll_count: snapshot.entries.length
  }

  return { state: loaded, effects: [fetch], facts: [] }
}

function seedLive(state: LoadingSession, draft: QueueSeed, at: Date): LiveSeed {
  const cards = contentOf(draft.cards, at)
  const queue = draft.cards.map((card) => card.id)

  const live = seed({
    session_id: draft.session_id,
    deck_ids: state.deck_ids,
    queue,
    sides: draft.sides
  })

  return { live, cards, decks: state.decks }
}

function restoreLoaded(
  state: LoadingSession,
  cards: Card[],
  rolls: number[],
  at: Date
): BootTransition {
  const snapshot = state.pending_restore

  if (!snapshot) return unchanged(state)

  const content = contentOf(cards, at)
  const input = restoreInputOf(snapshot, content, at)
  const restored = restore({ ...input, rolls })
  const live = resume(restored)

  return { live, cards: content, decks: state.decks }
}

function resume(restored: Transition): Transition {
  if (restored.record.phase === 'summary') return restored

  const started = start(restored.record)

  return {
    record: started.record,
    effects: [...restored.effects, ...started.effects],
    facts: [...restored.facts, ...started.facts]
  }
}

function contentOf(cards: readonly Card[], at: Date): ReadonlyMap<number, Card> {
  const entries = cards.map((card): [number, Card] => [card.id, withReview(card, at)])

  return new Map(entries)
}

function withReview(card: Card, at: Date): Card {
  const review = card.review ?? (createEmptyCard(at) as Review)

  return { ...card, review }
}

function isSameDeckSet(left_ids: number[], right_ids: number[]) {
  const left_set = new Set(left_ids)
  const right_set = new Set(right_ids)

  return left_set.size === right_set.size && right_ids.every((id) => left_set.has(id))
}

function unchanged(state: StudySession): SessionTransition {
  return { state, effects: [], facts: [] }
}
