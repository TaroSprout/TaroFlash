import {
  HAND_POWER_UP_BY_KEY,
  HAND_POWER_UPS,
  spendFortune,
  type HandCharges,
  type HandKey,
  type HandPowerUp
} from '@shared/powerups'
import { activeId, laterIds, recordOf } from './session-progress'
import { scoreHandPlay } from './session-powerups'
import type { SessionFact } from './session-facts'
import type { HandOffer, HandState, SessionRecord, Transition } from './session-record-types'
import type { StudySession } from './session-types'

export type HandIntent =
  | { kind: 'play-hand'; key: HandKey }
  | { kind: 'pick-offer'; card_id: number }
  | { kind: 'cancel-offer' }

export type OfferedCard = {
  card_id: number
  deck_id: Card['deck_id']
}

export type Payment = { fortune: number; played: readonly HandKey[] }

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

function validOffer(record: SessionRecord): HandOffer | null {
  const offer = record.hand?.offer ?? null

  if (!offer || offer.card_id !== activeId(record)) return null

  const later = laterIds(record)

  return offer.offered.every((id) => later.includes(id)) ? offer : null
}

export function openOfferOf(record: SessionRecord): HandOffer | null {
  const offer = validOffer(record)

  return offer?.open ? offer : null
}

export function isOfferOpen(session: StudySession): boolean {
  const record = recordOf(session)

  return record !== null && openOfferOf(record) !== null
}

function chargesLeft(hand: HandState, key: HandKey): number {
  const played = hand.played.filter((playedKey) => playedKey === key)

  return (hand.charges[key] ?? 0) - played.length
}

function payment(record: SessionRecord, powerUp: HandPowerUp<HandKey>): Payment | null {
  const { hand } = record
  const { key } = powerUp.item

  if (!hand || chargesLeft(hand, key) < powerUp.cost.charges) return null

  const fortune = spendFortune(record.score.fortune, powerUp.cost.fortune)

  if (fortune === null) return null

  return { fortune, played: [...hand.played, key] }
}

export function canPlayHand(record: SessionRecord, key: HandKey): boolean {
  const powerUp = HAND_POWER_UP_BY_KEY[key]

  if (record.phase !== 'studying' || !record.hand) return false
  if (activeId(record) === null || openOfferOf(record)) return false
  if (laterIds(record).length === 0) return false

  return payment(record, powerUp) !== null
}

export function playHand(record: SessionRecord, key: HandKey): Transition {
  const powerUp = HAND_POWER_UP_BY_KEY[key]
  const card_id = activeId(record)
  const later = laterIds(record)

  if (card_id === null || !canPlayHand(record, key)) return unchanged(record)

  const stored = validOffer(record)
  const { offers } = powerUp.change

  if (stored?.key === key) return opened(record, { ...stored, open: true })
  if (later.length <= offers) return opened(record, { key, card_id, offered: later, open: true })

  return { record, effects: [{ kind: 'deal-offer', key, card_id, count: offers }], facts: [] }
}

export function dealOffer(record: SessionRecord, { key, card_id, rolls }: Dealt): Transition {
  if (record.phase !== 'studying' || !record.hand) return unchanged(record)
  if (activeId(record) !== card_id || openOfferOf(record)) return unchanged(record)

  const pool = laterIds(record)
  const offered = drawn(pool, rolls)

  if (offered.length === 0) return unchanged(record)

  return opened(record, { key, card_id, offered, open: true })
}

export function pickOffer(record: SessionRecord, card_id: number): Transition {
  const offer = openOfferOf(record)

  if (record.phase !== 'studying' || !offer || !record.hand || !offer.offered.includes(card_id)) {
    return unchanged(record)
  }

  const paid = payment(record, HAND_POWER_UP_BY_KEY[offer.key])
  const entry = {
    kind: 'hand-play',
    key: offer.key,
    card_id: offer.card_id,
    picked: card_id
  } as const
  const score = scoreHandPlay(record.score, entry)

  if (!paid || !score) return unchanged(record)

  const queue = swapped(record.queue, offer.card_id, card_id)
  const hand: HandState = { ...record.hand, played: paid.played, offer: null }
  const facts: SessionFact[] = [
    { kind: 'spend-play', key: offer.key, play: paid.played.length - 1 },
    { kind: 'card-served', card_id }
  ]

  return { record: { ...record, queue, score, hand }, effects: [], facts }
}

export function cancelOffer(record: SessionRecord): Transition {
  const offer = openOfferOf(record)

  if (!offer || !record.hand) return unchanged(record)

  const hand: HandState = { ...record.hand, offer: { ...offer, open: false } }

  return unchanged({ ...record, hand })
}

export function offeredCardsOf(session: StudySession): OfferedCard[] | null {
  const record = recordOf(session)
  const offer = record ? openOfferOf(record) : null

  if (!offer || session.status !== 'live') return null

  return offer.offered.flatMap((card_id): OfferedCard[] => {
    const card = session.cards.get(card_id)

    if (!card) return []

    return [{ card_id, deck_id: card.deck_id }]
  })
}

export function handChargesOf(record: SessionRecord): HandCharges {
  const { hand } = record

  if (!hand) return {}

  const left = HAND_POWER_UPS.map(({ item }) => [item.key, chargesLeft(hand, item.key)])

  return Object.fromEntries(left)
}

function opened(record: SessionRecord, offer: HandOffer): Transition {
  if (!record.hand) return unchanged(record)

  return unchanged({ ...record, hand: { ...record.hand, offer } })
}

function drawn(pool: readonly number[], rolls: readonly number[]): number[] {
  const left = [...pool]

  return rolls.flatMap((roll) => {
    const scaled = Math.floor(roll * left.length)
    const index = Math.min(scaled, left.length - 1)

    return left.length === 0 ? [] : left.splice(index, 1)
  })
}

function swapped(queue: readonly number[], from: number, to: number): number[] {
  return queue.map((id) => {
    if (id === from) return to
    if (id === to) return from

    return id
  })
}

function unchanged(record: SessionRecord): Transition {
  return { record, effects: [], facts: [] }
}
