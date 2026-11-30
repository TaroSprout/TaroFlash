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
import type { AwardEffect } from './session-rewards'
import { isAwardFact, type SessionFact } from './session-facts'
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
      saving: boolean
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
  | { type: 'card-save-requested'; card_id: number; values: Partial<Card> }
  | { type: 'card-save-settled'; card_id: number; values: Partial<Card>; ok: boolean }
  | { type: 'delete-requested'; card_ids: number[] }
  | { type: 'delete-settled'; card_ids: number[]; ok: boolean }
  | { type: 'card-removed'; card_id: number }

type SaveSettled = Extract<SessionEvent, { type: 'save-settled' }>

type CardSaveSettled = Extract<SessionEvent, { type: 'card-save-settled' }>

type DeleteSettled = Extract<SessionEvent, { type: 'delete-settled' }>

type LiveSession = Extract<StudySession, { status: 'live' }>

type CardWriteEffect =
  | { kind: 'save-card'; card: Card; values: Partial<Card> }
  | { kind: 'delete-cards'; cards: Card[] }

type ResolvedEffect =
  | { kind: 'hold'; ms: number }
  | { kind: 'flush'; deck_ids: number[] }
  | { kind: 'close'; session_id: string }
  | AwardEffect

export type StudyEffect =
  | Exclude<SessionEffect, { kind: ResolvedEffect['kind'] }>
  | ResolvedEffect
  | { kind: 'persist'; snapshot: PersistedSession }
  | CardWriteEffect
  | BootEffect

export type SessionTransition = {
  state: StudySession
  effects: StudyEffect[]
  facts: SessionFact[]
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
  if (event.type === 'card-removed') return dropCards(state, [event.card_id])
  if (event.type === 'save-settled') return stepLive(state, (record) => settleSave(record, event))
  if (event.type === 'hold-expired') return stepLive(state, holdExpired)
  if (event.type === 'close-confirmed') return stepLive(state, closeConfirmed)
  if (event.type === 'card-save-requested') return requestSave(state, event.card_id, event.values)
  if (event.type === 'card-save-settled') return settleCardSave(state, event)
  if (event.type === 'delete-requested') return requestDelete(state, event.card_ids)
  if (event.type === 'delete-settled') return settleDelete(state, event)

  const loaded = load(state, event)

  return 'live' in loaded ? liveSession(loaded) : loaded
}

function stepLive(state: StudySession, step: SessionStep): SessionTransition {
  if (state.status !== 'live') return unchanged(state)

  const transition = step(state.record)
  const effects = resolveEffects(transition)
  const { facts } = transition

  if (transition.record === state.record) return { state, effects, facts }

  return { state: { ...state, record: transition.record }, effects, facts }
}

function persisted(before: StudySession, next: SessionTransition): SessionTransition {
  const record = recordOf(next.state)

  if (!record || record === recordOf(before)) return next

  const persist: StudyEffect = { kind: 'persist', snapshot: snapshotOf(record) }

  return { ...next, effects: [...next.effects, persist] }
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
  const state: StudySession = { status: 'live', record: live.record, cards, decks, saving: false }

  return { state, effects, facts: live.facts }
}

function resolveEffects({ record, effects, facts }: Transition): StudyEffect[] {
  const { session_id } = record
  const awards = facts.filter(isAwardFact).map((fact): AwardEffect => ({ ...fact, session_id }))
  const resolved = effects.map((effect) => resolveEffect(effect, record))

  return [...awards, ...resolved]
}

function resolveEffect(effect: SessionEffect, record: SessionRecord): StudyEffect {
  if (effect.kind === 'hold') return { kind: 'hold', ms: SUMMARY_HOLD_MS }
  if (effect.kind === 'flush') return { kind: 'flush', deck_ids: record.deck_ids }
  if (effect.kind === 'close') return { kind: 'close', session_id: record.session_id }

  return effect
}

function requestSave(
  state: StudySession,
  card_id: number,
  values: Partial<Card>
): SessionTransition {
  const card = state.status === 'live' ? state.cards.get(card_id) : undefined

  if (state.status !== 'live' || !card) return unchanged(state)

  const effects: StudyEffect[] = [{ kind: 'save-card', card, values }]

  return { state: { ...state, saving: true }, effects, facts: [] }
}

function settleCardSave(state: StudySession, settled: CardSaveSettled): SessionTransition {
  if (state.status !== 'live') return unchanged(state)

  const done = { ...state, saving: false }

  if (!settled.ok) return unchanged(done)

  const edited = editCard(done, settled.card_id, settled.values)

  return unchanged(edited)
}

function editCard(state: LiveSession, card_id: number, values: Partial<Card>): LiveSession {
  const card = state.cards.get(card_id)

  if (!card) return state

  const cards = new Map(state.cards)
  cards.set(card_id, { ...card, ...values })

  return { ...state, cards }
}

function requestDelete(state: StudySession, card_ids: number[]): SessionTransition {
  if (state.status !== 'live') return unchanged(state)

  const cards = card_ids.flatMap((card_id) => state.cards.get(card_id) ?? [])

  if (cards.length === 0) return unchanged(state)

  return { state, effects: [{ kind: 'delete-cards', cards }], facts: [] }
}

function settleDelete(state: StudySession, { card_ids, ok }: DeleteSettled): SessionTransition {
  if (!ok) return unchanged(state)

  return dropCards(state, card_ids)
}

function dropCards(state: StudySession, card_ids: number[]): SessionTransition {
  const untouched = unchanged(state)

  return card_ids.reduce<SessionTransition>((done, card_id) => {
    const next = stepLive(done.state, (record) => drop(record, card_id))

    return {
      state: next.state,
      effects: [...done.effects, ...next.effects],
      facts: [...done.facts, ...next.facts]
    }
  }, untouched)
}

function unchanged(state: StudySession): SessionTransition {
  return { state, effects: [], facts: [] }
}
