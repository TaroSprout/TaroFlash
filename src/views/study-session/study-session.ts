import {
  closeConfirmed,
  drop,
  holdExpired,
  start,
  stop,
  type SaveStatus,
  type SessionEffect,
  type SessionRecord,
  type SessionStep,
  type Transition
} from './session-record'
import { grade, saveConfirmed, saveFailed, type ScheduledGrade } from './session-grading'
import { recordOf, reviewedCount } from './session-progress'
import { snapshotOf, type PersistedSession } from './session-snapshot'
import {
  load,
  open,
  release,
  retry,
  type BootEffect,
  type LiveSeed,
  type QueueSeed
} from './session-boot'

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
  | { type: 'left' }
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

type SaveSettled = Extract<SessionEvent, { type: 'save-settled' }>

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

export function reduce(state: StudySession, event: SessionEvent): SessionTransition {
  const next = route(state, event)

  return persisted(state, next)
}

function route(state: StudySession, event: SessionEvent): SessionTransition {
  if (state.status === 'released') return unchanged(state)
  if (event.type === 'exited') return release()
  if (event.type === 'left') return leave(state)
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

  const loaded = load(state, event)

  return 'live' in loaded ? liveSession(loaded) : loaded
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

function leave(state: StudySession): SessionTransition {
  const record = recordOf(state)

  if (record?.phase === 'ending') return unchanged(state)
  if (record?.phase === 'studying' && reviewedCount(record) > 0) return stepLive(state, stop)

  return release()
}

function liveSession({ live, cards, decks }: LiveSeed): SessionTransition {
  const effects = resolveEffects(live)

  return { state: { status: 'live', record: live.record, cards, decks }, effects }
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

function unchanged(state: StudySession): SessionTransition {
  return { state, effects: [] }
}
