import { closeConfirmed, drop, holdExpired, start, stop } from './session-record'
import { grade, saveConfirmed, saveFailed } from './session-grading'
import { playPowerUp } from './session-powerups'
import { recordOf } from './session-progress'
import { recordClips } from './session-bonuses'
import { snapshotOf } from './session-snapshot'
import { load, open, release, retry, type LiveSeed } from './session-boot'
import type { SessionRecord, SessionStep, Transition } from './session-record-types'
import type { SessionEvent, SessionTransition, StudyEffect, StudySession } from './session-types'

type SaveSettled = Extract<SessionEvent, { type: 'save-settled' }>

type CardSaveSettled = Extract<SessionEvent, { type: 'card-save-settled' }>

type DeleteSettled = Extract<SessionEvent, { type: 'delete-settled' }>

type PowerUpRolled = Extract<SessionEvent, { type: 'power-up-rolled' }>

type LiveSession = Extract<StudySession, { status: 'live' }>

type RecordEvent = Extract<SessionEvent, { type: (typeof RECORD_EVENTS)[number] }>

const RECORD_EVENTS = [
  'started',
  'graded',
  'card-removed',
  'save-settled',
  'hold-expired',
  'close-confirmed',
  'power-up',
  'power-up-rolled'
] as const satisfies readonly SessionEvent['type'][]

export function reduce(state: StudySession, event: SessionEvent): SessionTransition {
  return reduceAll(state, [event])
}

export function reduceAll(state: StudySession, events: readonly SessionEvent[]): SessionTransition {
  const untouched = unchanged(state)
  const next = events.reduce(routeAfter, untouched)

  return persisted(state, next)
}

function routeAfter(done: SessionTransition, event: SessionEvent): SessionTransition {
  const next = route(done.state, event)

  return {
    state: next.state,
    effects: [...done.effects, ...next.effects],
    facts: [...done.facts, ...next.facts]
  }
}

function route(state: StudySession, event: SessionEvent): SessionTransition {
  if (state.status === 'released') return unchanged(state)
  if (event.type === 'exited') return release()
  if (event.type === 'left') return leave(state)
  if (event.type === 'opened') return open(state, event.deck_ids, event.stored)
  if (event.type === 'retried') return retry(state)
  if (isRecordEvent(event)) return stepRecord(state, event)
  if (event.type === 'card-save-requested') return requestSave(state, event.card_id, event.values)
  if (event.type === 'card-save-settled') return settleCardSave(state, event)
  if (event.type === 'delete-requested') return requestDelete(state, event.card_ids)
  if (event.type === 'delete-settled') return settleDelete(state, event)

  const loaded = load(state, event)

  if (!('live' in loaded)) return loaded

  const live = liveSession(loaded)

  return concluded(state, live)
}

function isRecordEvent(event: SessionEvent): event is RecordEvent {
  return (RECORD_EVENTS as readonly string[]).includes(event.type)
}

function stepRecord(state: StudySession, event: RecordEvent): SessionTransition {
  const step = recordStepOf(event)

  return stepLive(state, step)
}

function recordStepOf(event: RecordEvent): SessionStep {
  if (event.type === 'started') return (record) => start(record, event.powerups)
  if (event.type === 'graded') return (record) => grade(record, event.scheduled)
  if (event.type === 'card-removed') return (record) => drop(record, event.card_id)
  if (event.type === 'save-settled') return (record) => settleSave(record, event)
  if (event.type === 'hold-expired') return holdExpired
  if (event.type === 'close-confirmed') return closeConfirmed
  if (event.type === 'power-up') return (record) => playPowerUp(record, event.act)

  return (record) => rollPowerUp(record, event)
}

function rollPowerUp(record: SessionRecord, { key, card_id, rolls }: PowerUpRolled): Transition {
  return playPowerUp(record, { kind: 'rolled', key, card_id, rolls })
}

function stepLive(state: StudySession, step: SessionStep): SessionTransition {
  if (state.status !== 'live') return unchanged(state)

  const transition = step(state.record)
  const { effects, facts } = transition

  if (transition.record === state.record) return { state, effects, facts }

  const next = { state: { ...state, record: transition.record }, effects, facts }

  return concluded(state, next)
}

function concluded(before: StudySession, transition: SessionTransition): SessionTransition {
  const record = recordOf(transition.state)

  if (record?.phase !== 'summary' || recordOf(before)?.phase === 'summary') return transition
  if (recordClips(record) > 0) return transition

  const released = release()
  const effects = [...transition.effects, ...released.effects]

  return { state: released.state, effects, facts: transition.facts }
}

function persisted(before: StudySession, next: SessionTransition): SessionTransition {
  const record = recordOf(next.state)

  if (!record || record === recordOf(before)) return next

  const persist: StudyEffect = { kind: 'persist', snapshot: snapshotOf(record) }

  return { ...next, effects: [...next.effects, persist] }
}

function settleSave(record: SessionRecord, { card_id, outcome }: SaveSettled): Transition {
  if (outcome === 'saved') return saveConfirmed(record, card_id)

  return saveFailed(record, card_id)
}

function leave(state: StudySession): SessionTransition {
  const record = recordOf(state)

  if (record?.phase === 'ending') return unchanged(state)
  if (record?.phase === 'studying' && record.entries.length > 0) return stepLive(state, stop)

  return release()
}

function liveSession({ live, cards, decks, climb, warm }: LiveSeed): SessionTransition {
  const state: StudySession = {
    status: 'live',
    record: live.record,
    cards,
    decks,
    climb,
    saving: false
  }

  return { state, effects: [warm, ...live.effects], facts: live.facts }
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
  const removals = card_ids.map((card_id): SessionEvent => ({ type: 'card-removed', card_id }))

  const untouched = unchanged(state)

  return removals.reduce(routeAfter, untouched)
}

function unchanged(state: StudySession): SessionTransition {
  return { state, effects: [], facts: [] }
}
