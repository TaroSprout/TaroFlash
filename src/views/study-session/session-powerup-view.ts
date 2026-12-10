import {
  canPlay,
  chargesLeft,
  HAND_POWER_UPS,
  type HandCharges,
  type HandKey,
  type PendingChoice
} from '@shared/powerups'
import { recordOf } from './session-progress'
import { pendingChoiceOf, playContextOf } from './session-powerups'
import type { SessionRecord } from './session-record-types'
import type { StudySession } from './session-types'

export type OfferedCard = {
  card_id: number
  deck_id: Card['deck_id']
}

export type PendingChoiceView = {
  key: HandKey
  kind: PendingChoice['kind']
  cards: OfferedCard[]
}

export type HandPlayable = Partial<Record<HandKey, boolean>>

export function pendingChoiceViewOf(session: StudySession): PendingChoiceView | null {
  const record = recordOf(session)
  const pending = record ? pendingChoiceOf(record) : null

  if (!pending || session.status !== 'live') return null

  const cards = pending.options.flatMap((card_id): OfferedCard[] => {
    const card = session.cards.get(card_id)

    if (!card) return []

    return [{ card_id, deck_id: card.deck_id }]
  })

  return { key: pending.key, kind: pending.kind, cards }
}

export function chargesLeftOf(record: SessionRecord): HandCharges {
  return record.powerups ? chargesLeft(record.powerups) : {}
}

export function playableOf(record: SessionRecord): HandPlayable {
  const playable = HAND_POWER_UPS.map(({ item }) => [item.key, canPlayPowerUp(record, item.key)])

  return Object.fromEntries(playable)
}

function canPlayPowerUp(record: SessionRecord, key: HandKey): boolean {
  if (record.phase !== 'studying' || !record.powerups) return false

  const ctx = playContextOf(record)

  return canPlay(record.powerups, key, ctx)
}
