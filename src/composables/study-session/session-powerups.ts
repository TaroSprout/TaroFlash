import type { PendingChoice, PlayAct, PlayContext } from '@shared/powerups'
import { playRound, previewRound, type PlayedRound } from './round'
import { roundPending } from './round-read'
import type { ArrivalPreview } from './round-types'
import { spendFact, type SessionFact } from './session-facts'
import type { SessionEffect, SessionRecord, Transition } from './session-record-types'
import type { StudySession } from './session-types'
import { activeId, laterIds, recordOf } from './session-progress'

export function arrivalPreviewOf(record: SessionRecord): ArrivalPreview | null {
  const card_id = activeId(record)

  if (record.phase !== 'studying' || card_id === null) return null

  return previewRound(record.round, card_id)
}

export function playContextOf(record: SessionRecord): PlayContext {
  return { card_id: activeId(record), pool: laterIds(record) }
}

export function pendingChoiceOf(record: SessionRecord): PendingChoice | null {
  const ctx = playContextOf(record)

  return roundPending(record.round, ctx)
}

export function hasPendingChoice(session: StudySession): boolean {
  const record = recordOf(session)

  return record !== null && pendingChoiceOf(record) !== null
}

export function playPowerUp(record: SessionRecord, act: PlayAct): Transition {
  if (!isPlayableIn(record, act)) return { record, effects: [], facts: [] }

  const ctx = playContextOf(record)
  const outcome = playRound(record.round, act, ctx)
  const facts = [...outcome.spends.map(spendFact), ...servedFacts(outcome)]
  const effects = rollEffects(outcome)

  if (outcome.round === record.round && !outcome.swap) return { record, effects, facts }

  const queue = outcome.swap ? swapped(record.queue, outcome.swap) : record.queue

  return { record: { ...record, queue, round: outcome.round }, effects, facts }
}

function isPlayableIn(record: SessionRecord, act: PlayAct): boolean {
  return act.kind === 'dismiss' || record.phase === 'studying'
}

function servedFacts({ served }: PlayedRound): SessionFact[] {
  return served === undefined ? [] : [{ kind: 'card-served', card_id: served }]
}

function rollEffects({ roll }: PlayedRound): SessionEffect[] {
  return roll ? [{ kind: 'roll-power-up', ...roll }] : []
}

function swapped(queue: readonly string[], { from, to }: { from: string; to: string }): string[] {
  return queue.map((id) => {
    if (id === from) return to
    if (id === to) return from

    return id
  })
}
