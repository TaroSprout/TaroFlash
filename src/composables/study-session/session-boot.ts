import { createEmptyCard } from 'ts-fsrs'
import { FRESH_CLIMB } from '@/utils/run/defaults'
import { backfillRound, dealRound } from './round'
import { isDealt } from './round-read'
import type { DealtCard } from './round-types'
import { coverPathsOf, indexDecks } from './deck-index'
import { forecastOf } from './session-grading'
import { restore, seed, start } from './session-record'
import { restoreInputOf } from './session-snapshot'
import { parseSnapshot } from './session-snapshot-parse'
import type { RunClimb } from '@type/study-session'
import type { RestoreInput, Transition } from './session-record-types'
import type {
  BootEffect,
  QueueSeed,
  SessionEvent,
  SessionTransition,
  StudySession
} from './session-types'

type LoadingSession = Extract<StudySession, { status: 'loading' }>

type LoadEvent = Extract<SessionEvent, { attempt: number }>

export type LiveSeed = {
  live: Transition
  cards: ReadonlyMap<number, Card>
  decks: readonly SessionDeck[]
  climb: RunClimb
  warm: BootEffect
}

export type BootTransition = SessionTransition | LiveSeed

export const UNOPENED: StudySession = {
  status: 'loading',
  deck_ids: [],
  attempt: 0,
  decks: [],
  climb: FRESH_CLIMB
}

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

  const opened: LoadingSession = {
    status: 'loading',
    deck_ids,
    attempt: 1,
    decks: [],
    climb: FRESH_CLIMB
  }
  const snapshot = parseSnapshot(stored)
  const fetch = fetchBootstrap(opened)

  if (stored === undefined) return { state: opened, effects: [fetch], facts: [] }
  if (!snapshot || !isSameDeckSet(snapshot.deck_ids, deck_ids))
    return { state: opened, effects: [CLEAR_SNAPSHOT, fetch], facts: [] }

  return { state: { ...opened, pending_restore: snapshot }, effects: [fetch], facts: [] }
}

export function nextRound(state: StudySession): SessionTransition {
  if (state.status !== 'live' || state.record.phase !== 'summary') return unchanged(state)

  const loading: LoadingSession = {
    status: 'loading',
    deck_ids: state.record.deck_ids,
    attempt: 1,
    decks: state.decks,
    climb: state.climb
  }

  return { state: loading, effects: [CLEAR_SNAPSHOT, fetchBootstrap(loading)], facts: [] }
}

export function isRestoring(session: StudySession): boolean {
  return session.status !== 'live' && session.status !== 'released' && !!session.pending_restore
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

  return restoreLoaded(state, event.cards, event.at)
}

function fetchBootstrap({ attempt, deck_ids }: LoadingSession): BootEffect {
  return { kind: 'fetch-bootstrap', attempt, deck_ids }
}

function bootstrapLoaded(
  state: LoadingSession,
  { decks, climb, draft, at }: Extract<SessionEvent, { type: 'bootstrap-loaded' }>
): BootTransition {
  const loaded: LoadingSession = { ...state, decks, climb }
  const snapshot = loaded.pending_restore

  if (!snapshot && !draft.cards.length) return release()
  if (!snapshot) return seedLive(loaded, draft, at)
  if (!snapshot.queue.length) return restoreLoaded(loaded, [], at)

  const fetch: BootEffect = {
    kind: 'fetch-cards',
    attempt: loaded.attempt,
    card_ids: snapshot.queue
  }

  return { state: loaded, effects: [fetch], facts: [] }
}

function seedLive(state: LoadingSession, draft: QueueSeed, at: Date): LiveSeed {
  const cards = contentOf(draft.cards, at)
  const queue = draft.cards.map((card) => card.id)
  const dealing = [...cards.values()]
  const dealt = dealtOf(state.decks, dealing, at)
  const { tier, moons } = draft
  const round = dealRound(dealt, { stage: state.climb.stage, tier, moons })

  const live = seed({
    session_id: draft.session_id,
    deck_ids: state.deck_ids,
    queue,
    sides: draft.sides,
    round
  })

  return liveSeedOf(live, cards, state)
}

function dealtOf(
  decks: readonly SessionDeck[],
  cards: readonly Card[],
  at: Date
): Record<number, DealtCard> {
  const index = indexDecks(decks)
  const entries = cards.map((card): [number, DealtCard] => {
    const scheduler = index.schedulerFor(card.deck_id)

    return [card.id, forecastOf(card, scheduler, at)]
  })

  return Object.fromEntries(entries)
}

function undealtOf(input: RestoreInput, content: ReadonlyMap<number, Card>): Card[] {
  const undealt = input.queue.filter((id) => !isDealt(input.round, id))

  return undealt.flatMap((id) => content.get(id) ?? [])
}

function restoreLoaded(state: LoadingSession, cards: Card[], at: Date): BootTransition {
  const snapshot = state.pending_restore

  if (!snapshot) return unchanged(state)

  const content = contentOf(cards, at)
  const input = restoreInputOf(snapshot, content, at)

  if (isEmptyHand(input)) return release()

  const undealt = undealtOf(input, content)
  const backfill = dealtOf(state.decks, undealt, at)
  const round = backfillRound(input.round, backfill)
  const restored = restore({ ...input, round })
  const live = resume(restored)

  return liveSeedOf(live, content, state)
}

function isEmptyHand({ completed, entries, queue }: RestoreInput): boolean {
  return !completed && !entries.length && !queue.length
}

function liveSeedOf(
  live: Transition,
  cards: ReadonlyMap<number, Card>,
  { decks, climb }: LoadingSession
): LiveSeed {
  const warm = warmCovers(live.record.queue, cards, decks)

  return { live, cards, decks, climb, warm }
}

function warmCovers(
  queue: readonly number[],
  cards: ReadonlyMap<number, Card>,
  decks: readonly SessionDeck[]
): BootEffect {
  const dealt = queue.flatMap((id) => cards.get(id) ?? [])
  const paths = coverPathsOf(dealt, decks)

  return { kind: 'warm-covers', paths }
}

function resume(restored: Transition): Transition {
  if (restored.record.phase === 'summary') return restored

  const started = start(restored.record, { equipped: [], charges: {} })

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
