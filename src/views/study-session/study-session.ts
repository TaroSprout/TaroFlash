import { createEmptyCard } from 'ts-fsrs'
import {
  closeConfirmed,
  drop,
  holdExpired,
  restore,
  seed,
  start,
  stop,
  type RolledSides,
  type SaveStatus,
  type SessionEffect,
  type SessionRecord,
  type SessionStep,
  type Transition
} from './session-record'
import { grade, saveConfirmed, saveFailed, type ScheduledGrade } from './session-grading'
import { recordOf } from './session-progress'
import {
  parseSnapshot,
  restoreInputOf,
  snapshotOf,
  type PersistedSession
} from './session-snapshot'

type Boot = {
  deck_ids: number[]
  attempt: number
  decks: readonly SessionDeck[]
  pending_restore?: PersistedSession
}

export type StudySession =
  | ({ status: 'loading' } & Boot)
  | ({ status: 'load-failed' } & Boot)
  | {
      status: 'live'
      record: SessionRecord
      cards: ReadonlyMap<number, Card>
      decks: readonly SessionDeck[]
    }
  | { status: 'released' }

type LoadingSession = Extract<StudySession, { status: 'loading' }>

export type QueueSeed = { session_id: string; cards: Card[]; sides: RolledSides }

export type SessionEvent =
  | { type: 'opened'; deck_ids: number[]; stored: unknown }
  | {
      type: 'bootstrap-loaded'
      attempt: number
      decks: SessionDeck[]
      draft: QueueSeed
      at: Date
    }
  | { type: 'restore-loaded'; attempt: number; cards: Card[]; rolls: number[]; at: Date }
  | { type: 'load-failed'; attempt: number }
  | { type: 'retried' }
  | { type: 'started' }
  | { type: 'graded'; scheduled: ScheduledGrade }
  | { type: 'stopped' }
  | {
      type: 'save-settled'
      card_id: number
      outcome: Exclude<SaveStatus, 'pending'>
      roll: number
    }
  | { type: 'hold-expired' }
  | { type: 'close-confirmed' }
  | { type: 'exited' }
  | { type: 'card-edited'; card_id: number; values: Partial<Card> }
  | { type: 'card-removed'; card_id: number }

type LoadEvent = Extract<SessionEvent, { attempt: number }>

type SaveSettled = Extract<SessionEvent, { type: 'save-settled' }>

export type BootEffect =
  | { kind: 'fetch-bootstrap'; attempt: number; deck_ids: number[] }
  | { kind: 'fetch-cards'; attempt: number; card_ids: number[]; roll_count: number }
  | { kind: 'notify-load-failed' }
  | { kind: 'clear-snapshot' }
  | { kind: 'exit' }

type ResolvedEffect =
  | { kind: 'hold'; ms: number }
  | { kind: 'flush'; deck_ids: number[] }
  | { kind: 'close'; session_id: string }

export type StudyEffect =
  | Exclude<SessionEffect, { kind: ResolvedEffect['kind'] }>
  | ResolvedEffect
  | { kind: 'persist'; snapshot: PersistedSession }
  | BootEffect

export type SessionTransition = {
  state: StudySession
  effects: StudyEffect[]
}

export const SUMMARY_HOLD_MS = 1000

export const UNOPENED: StudySession = { status: 'loading', deck_ids: [], attempt: 0, decks: [] }

const RELEASED: StudySession = { status: 'released' }

const NOTIFY_LOAD_FAILED: BootEffect = { kind: 'notify-load-failed' }
const CLEAR_SNAPSHOT: BootEffect = { kind: 'clear-snapshot' }
const EXIT: BootEffect = { kind: 'exit' }

export function reduce(state: StudySession, event: SessionEvent): SessionTransition {
  const next = route(state, event)

  return persisted(state, next)
}

function route(state: StudySession, event: SessionEvent): SessionTransition {
  if (state.status === 'released') return unchanged(state)
  if (event.type === 'exited') return release()
  if (event.type === 'opened') return open(state, event.deck_ids, event.stored)
  if (event.type === 'retried') return retry(state)
  if (event.type === 'started') return stepLive(state, start)
  if (event.type === 'graded') return stepLive(state, (record) => grade(record, event.scheduled))
  if (event.type === 'stopped') return stepLive(state, stop)
  if (event.type === 'card-removed') return stepLive(state, (record) => drop(record, event.card_id))
  if (event.type === 'save-settled') return stepLive(state, (record) => settleSave(record, event))
  if (event.type === 'hold-expired') return stepLive(state, holdExpired)
  if (event.type === 'close-confirmed') return stepLive(state, closeConfirmed)
  if (event.type === 'card-edited') return editCard(state, event.card_id, event.values)

  return load(state, event)
}

function stepLive(state: StudySession, step: SessionStep): SessionTransition {
  if (state.status !== 'live') return unchanged(state)

  const transition = step(state.record)
  const effects = resolveEffects(transition)

  if (transition.record === state.record) return { state, effects }

  return { state: { ...state, record: transition.record }, effects }
}

function persisted(before: StudySession, next: SessionTransition): SessionTransition {
  const record = recordOf(next.state)

  if (!record || record === recordOf(before)) return next

  const persist: StudyEffect = { kind: 'persist', snapshot: snapshotOf(record) }

  return { state: next.state, effects: [...next.effects, persist] }
}

function settleSave(record: SessionRecord, { card_id, outcome, roll }: SaveSettled): Transition {
  if (outcome === 'saved') return saveConfirmed(record, card_id)

  return saveFailed(record, card_id, roll)
}

function release(): SessionTransition {
  return { state: RELEASED, effects: [CLEAR_SNAPSHOT, EXIT] }
}

function open(state: StudySession, deck_ids: number[], stored: unknown): SessionTransition {
  if (state !== UNOPENED) return unchanged(state)
  if (!deck_ids.length) return release()

  const opened: LoadingSession = { status: 'loading', deck_ids, attempt: 1, decks: [] }
  const snapshot = parseSnapshot(stored)
  const fetch = fetchBootstrap(opened)

  if (stored === undefined) return { state: opened, effects: [fetch] }
  if (!snapshot || !isSameDeckSet(snapshot.deck_ids, deck_ids))
    return { state: opened, effects: [CLEAR_SNAPSHOT, fetch] }

  return { state: { ...opened, pending_restore: snapshot }, effects: [fetch] }
}

function retry(state: StudySession): SessionTransition {
  if (state.status !== 'load-failed') return unchanged(state)

  const retrying: LoadingSession = { ...state, status: 'loading', attempt: state.attempt + 1 }

  return { state: retrying, effects: [fetchBootstrap(retrying)] }
}

function fetchBootstrap({ attempt, deck_ids }: LoadingSession): BootEffect {
  return { kind: 'fetch-bootstrap', attempt, deck_ids }
}

function load(state: StudySession, event: LoadEvent): SessionTransition {
  if (state.status !== 'loading' || state.attempt !== event.attempt) return unchanged(state)
  if (event.type === 'load-failed')
    return { state: { ...state, status: 'load-failed' }, effects: [NOTIFY_LOAD_FAILED] }
  if (event.type === 'bootstrap-loaded') return bootstrapLoaded(state, event)

  return restoreLoaded(state, event.cards, event.rolls, event.at)
}

function bootstrapLoaded(
  state: LoadingSession,
  { decks, draft, at }: Extract<SessionEvent, { type: 'bootstrap-loaded' }>
): SessionTransition {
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

  return { state: loaded, effects: [fetch] }
}

function seedLive(state: LoadingSession, draft: QueueSeed, at: Date): SessionTransition {
  const content = contentOf(draft.cards, at)
  const queue = draft.cards.map((card) => card.id)

  const seeded = seed({
    session_id: draft.session_id,
    deck_ids: state.deck_ids,
    queue,
    sides: draft.sides
  })

  return liveSession(seeded, content, state.decks)
}

function restoreLoaded(
  state: LoadingSession,
  cards: Card[],
  rolls: number[],
  at: Date
): SessionTransition {
  const snapshot = state.pending_restore

  if (!snapshot) return unchanged(state)

  const content = contentOf(cards, at)
  const input = restoreInputOf(snapshot, content, at)
  const restored = restore({ ...input, rolls })
  const resumed = resume(restored)

  return liveSession(resumed, content, state.decks)
}

function resume({ record, effects }: Transition): Transition {
  if (record.phase === 'summary') return { record, effects }

  const started = start(record)

  return { record: started.record, effects: [...effects, ...started.effects] }
}

function liveSession(
  transition: Transition,
  cards: ReadonlyMap<number, Card>,
  decks: readonly SessionDeck[]
): SessionTransition {
  const effects = resolveEffects(transition)

  return { state: { status: 'live', record: transition.record, cards, decks }, effects }
}

function resolveEffects({ record, effects }: Transition): StudyEffect[] {
  return effects.map((effect) => resolveEffect(effect, record))
}

function resolveEffect(effect: SessionEffect, record: SessionRecord): StudyEffect {
  if (effect.kind === 'hold') return { kind: 'hold', ms: SUMMARY_HOLD_MS }
  if (effect.kind === 'flush') return { kind: 'flush', deck_ids: record.deck_ids }
  if (effect.kind === 'close') return { kind: 'close', session_id: record.session_id }

  return effect
}

function editCard(state: StudySession, card_id: number, values: Partial<Card>): SessionTransition {
  if (state.status !== 'live') return unchanged(state)

  const card = state.cards.get(card_id)

  if (!card) return unchanged(state)

  const cards = new Map(state.cards)
  cards.set(card_id, { ...card, ...values })

  return { state: { ...state, cards }, effects: [] }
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
  return { state, effects: [] }
}
