import {
  canPlay,
  chargesLeft,
  pendingOf,
  type HandCharges,
  type HandKey,
  type PendingChoice,
  type PlayAct
} from '@shared/powerups'
import { recordOf } from './session-progress'
import { playContextOf, playPowerUp } from './session-powerups'
import type { SessionRecord, Transition } from './session-record-types'
import type { StudySession } from './session-types'

export type HandIntent =
  | { kind: 'play-hand'; key: HandKey }
  | { kind: 'pick-offer'; card_id: number }
  | { kind: 'cancel-offer' }

export type OfferedCard = {
  card_id: number
  deck_id: Card['deck_id']
}

type Dealt = { key: HandKey; card_id: number; rolls: readonly number[] }

const HAND_INTENT_KINDS: readonly string[] = [
  'play-hand',
  'pick-offer',
  'cancel-offer'
] satisfies readonly HandIntent['kind'][]

export function isHandIntent<T extends { kind: string }>(
  intent: T
): intent is Extract<T, { kind: HandIntent['kind'] }> {
  return HAND_INTENT_KINDS.includes(intent.kind)
}

export function openOfferOf(record: SessionRecord): PendingChoice | null {
  if (!record.powerups) return null

  const ctx = playContextOf(record)

  return pendingOf(record.powerups, ctx)
}

export function isOfferOpen(session: StudySession): boolean {
  const record = recordOf(session)

  return record !== null && openOfferOf(record) !== null
}

export function canPlayHand(record: SessionRecord, key: HandKey): boolean {
  if (record.phase !== 'studying' || !record.powerups) return false

  const ctx = playContextOf(record)

  return canPlay(record.powerups, key, ctx)
}

export function playHand(record: SessionRecord, key: HandKey): Transition {
  return whileStudying(record, { kind: 'play', key })
}

export function dealOffer(record: SessionRecord, { key, card_id, rolls }: Dealt): Transition {
  return whileStudying(record, { kind: 'rolled', key, card_id, rolls })
}

export function pickOffer(record: SessionRecord, card_id: number): Transition {
  return whileStudying(record, { kind: 'choose', option: card_id })
}

export function cancelOffer(record: SessionRecord): Transition {
  return playPowerUp(record, { kind: 'dismiss' })
}

export function offeredCardsOf(session: StudySession): OfferedCard[] | null {
  const record = recordOf(session)
  const offer = record ? openOfferOf(record) : null

  if (!offer || session.status !== 'live') return null

  return offer.options.flatMap((card_id): OfferedCard[] => {
    const card = session.cards.get(card_id)

    if (!card) return []

    return [{ card_id, deck_id: card.deck_id }]
  })
}

export function handChargesOf(record: SessionRecord): HandCharges {
  return record.powerups ? chargesLeft(record.powerups) : {}
}

function whileStudying(record: SessionRecord, act: PlayAct): Transition {
  if (record.phase !== 'studying') return { record, effects: [], facts: [] }

  return playPowerUp(record, act)
}
