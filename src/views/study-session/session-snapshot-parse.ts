import {
  isHandKey,
  isSlottedKey,
  LOADOUT_SLOTS,
  type HandCharges,
  type HandKey,
  type HistoryEntry,
  type SlottedKey
} from '@shared/powerups'
import { SNAPSHOT_VERSION } from '@/composables/study-session'
import type {
  DealtCard,
  FaceSide,
  Firing,
  HandOffer,
  HandState,
  ReviewEntry,
  RolledSides,
  SaveStatus,
  ScoredAnswer,
  SessionScore
} from './session-record-types'
import type { PersistedSession } from './session-types'

export function parseSnapshot(value: unknown): PersistedSession | undefined {
  if (!isObject(value)) return undefined

  const snapshot = parsedCore(value)

  if (!snapshot) return undefined

  return { ...snapshot, ...parsedExtras(value) }
}

function parsedCore(value: Record<string, unknown>): PersistedSession | undefined {
  const { version, session_id, deck_ids, queue, entries, sides, closed, completed } = value

  if (version !== SNAPSHOT_VERSION || typeof session_id !== 'string') return undefined
  if (!isIdList(deck_ids) || !isIdList(queue) || !isSideMap(sides)) return undefined
  if (typeof closed !== 'boolean' || typeof completed !== 'boolean') return undefined
  if (!Array.isArray(entries) || !entries.every(isEntry)) return undefined

  return {
    version,
    session_id,
    deck_ids,
    queue,
    entries: entries.map(withRetrievability),
    sides: parsedSides(sides),
    closed,
    completed
  }
}

function parsedExtras(value: Record<string, unknown>): Partial<PersistedSession> {
  const extras: Partial<PersistedSession> = { ...parsedTarget(value.target) }
  const score = parsedScore(value.score)
  const hand = parsedHand(value.hand)
  const dealt = parsedDealt(value.dealt)

  if (score) extras.score = score
  if (Array.isArray(value.loadout))
    extras.loadout = knownKeys(value.loadout).slice(0, LOADOUT_SLOTS)
  if (hand) extras.hand = hand
  if (dealt) extras.dealt = dealt

  return extras
}

function isSideMap(value: unknown): value is Record<string, unknown> {
  return isObject(value) && !Array.isArray(value)
}

function withRetrievability({ retrievability, ...entry }: ReviewEntry): ReviewEntry {
  if (typeof retrievability !== 'number') return entry

  return { ...entry, retrievability }
}

function parsedSides(sides: Record<string, unknown>): RolledSides {
  const parsed: Record<number, FaceSide> = {}

  for (const [key, side] of Object.entries(sides)) {
    const card_id = Number(key)

    if (Number.isInteger(card_id) && isFaceSide(side)) parsed[card_id] = side
  }

  return parsed
}

function parsedDealt(dealt: unknown): Record<number, DealtCard> | undefined {
  if (!isObject(dealt) || Array.isArray(dealt)) return undefined

  const parsed: Record<number, DealtCard> = {}

  for (const [key, card] of Object.entries(dealt)) {
    const card_id = Number(key)

    if (Number.isInteger(card_id) && isDealtCard(card)) parsed[card_id] = dealtCardOf(card)
  }

  return parsed
}

function isDealtCard(value: unknown): value is DealtCard {
  if (!isObject(value)) return false

  const { weight, difficulty_factor, before_interval, target_retention, is_new, foil } = value
  const measures = [weight, difficulty_factor, before_interval, target_retention]
  const flags = [value.overdue, value.lapsed]

  return (
    measures.every(isFiniteNumber) &&
    typeof is_new === 'boolean' &&
    typeof foil === 'boolean' &&
    flags.every(isOptionalFlag)
  )
}

function dealtCardOf({
  weight,
  difficulty_factor,
  before_interval,
  target_retention,
  is_new,
  foil,
  overdue,
  lapsed
}: DealtCard): DealtCard {
  return {
    weight,
    difficulty_factor,
    before_interval,
    target_retention,
    is_new,
    foil,
    overdue: overdue === true,
    lapsed: lapsed === true
  }
}

function parsedTarget(target: unknown): Pick<PersistedSession, 'target'> {
  return isFiniteNumber(target) ? { target } : {}
}

function parsedScore(score: unknown): SessionScore | undefined {
  if (!isObject(score)) return undefined

  const { points, fortune, scored, firings = [], history } = score

  if (!isFiniteNumber(points) || !isFiniteNumber(fortune) || !isIdList(scored)) return undefined
  if (!Array.isArray(firings)) return undefined

  return {
    points,
    fortune,
    scored,
    firings: knownFirings(firings),
    history: parsedHistory(history)
  }
}

function parsedHistory(history: unknown): HistoryEntry[] {
  if (!Array.isArray(history) || !history.every(isHistoryEntry)) return []

  return history.map(withAnswerFlags)
}

function withAnswerFlags(entry: HistoryEntry): HistoryEntry {
  if (entry.kind !== 'answer') return entry

  const { foil, overdue, lapsed } = entry.answer
  const flags = { foil: foil === true, overdue: overdue === true, lapsed: lapsed === true }

  return { ...entry, answer: { ...entry.answer, ...flags } }
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!isObject(value)) return false
  if (value.kind === 'answer') return isHistoryAnswer(value.answer)
  if (value.kind === 'hand-play') return isHandPlay(value)

  return false
}

function isHistoryAnswer(value: unknown): boolean {
  if (!isObject(value)) return false

  const { card_id, passed, is_new, before_interval, weight, difficulty_factor, target_retention } =
    value
  const measures = [before_interval, weight, difficulty_factor, target_retention]

  return (
    isId(card_id) &&
    typeof passed === 'boolean' &&
    typeof is_new === 'boolean' &&
    measures.every(isFiniteNumber) &&
    [value.foil, value.overdue, value.lapsed].every(isOptionalFlag)
  )
}

function isOptionalFlag(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean'
}

function isHandPlay({ key, card_id, picked }: Record<string, unknown>): boolean {
  return isHandKey(key) && isId(card_id) && isId(picked)
}

function knownFirings(firings: unknown[]): Firing[] {
  const known = firings.filter(isFiring).map(({ card_id, key }): Firing => ({ card_id, key }))
  const keyed = known.map((firing): [string, Firing] => [`${firing.card_id}:${firing.key}`, firing])
  const unique = new Map(keyed)

  return [...unique.values()]
}

function parsedHand(hand: unknown): HandState | undefined {
  if (!isObject(hand) || !Array.isArray(hand.played)) return undefined

  const charges = parsedCharges(hand.charges)

  if (!charges) return undefined

  const played = hand.played.filter(isHandKey)

  return { charges, played, offer: parsedOffer(hand.offer) }
}

function parsedCharges(charges: unknown): HandCharges | undefined {
  if (!isObject(charges) || Array.isArray(charges)) return undefined

  const known = Object.entries(charges).filter(
    (entry): entry is [HandKey, number] => isHandKey(entry[0]) && isCount(entry[1])
  )

  return Object.fromEntries(known)
}

function parsedOffer(offer: unknown): HandOffer | null {
  if (!isObject(offer)) return null

  const { key, card_id, offered, open } = offer

  if (!isHandKey(key) || !isId(card_id) || !isIdList(offered)) return null
  if (typeof open !== 'boolean') return null

  return { key, card_id, offered, open }
}

function isCount(value: unknown): value is number {
  return isId(value) && value >= 0
}

function isId(value: unknown): value is number {
  return Number.isInteger(value)
}

function knownKeys(keys: unknown[]): SlottedKey[] {
  const known = keys.filter(isSlottedKey)

  return [...new Set(known)]
}

function isEntry(value: unknown): value is ReviewEntry {
  if (!isObject(value)) return false

  const { card_id, result, review, prior, save } = value

  return (
    Number.isInteger(card_id) &&
    isAnswer(result) &&
    isObject(review) &&
    isObject(prior) &&
    isSaveStatus(save)
  )
}

function isFiring(value: unknown): value is Firing {
  return isObject(value) && Number.isInteger(value.card_id) && isSlottedKey(value.key)
}

function isAnswer(value: unknown): value is Pick<ScoredAnswer, 'card_id' | 'passed'> {
  return isObject(value) && Number.isInteger(value.card_id) && typeof value.passed === 'boolean'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isSaveStatus(value: unknown): value is SaveStatus {
  return value === 'pending' || value === 'saved' || value === 'failed'
}

function isFaceSide(value: unknown): value is FaceSide {
  return value === 'front' || value === 'back'
}

function isIdList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(Number.isInteger)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
