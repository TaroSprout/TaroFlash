import { createEmptyCard } from 'ts-fsrs'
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
import { isServing } from './session-progress'
import type {
  DealtCard,
  FaceSide,
  Firing,
  HandOffer,
  HandState,
  RestoreInput,
  ReviewEntry,
  RolledSides,
  SaveStatus,
  ScoredAnswer,
  SessionRecord,
  SessionScore
} from './session-record-types'
import type { PersistedSession } from './session-types'

export type PersistedEntry = ReviewEntry

export function snapshotOf(record: SessionRecord): PersistedSession {
  return {
    version: SNAPSHOT_VERSION,
    session_id: record.session_id,
    deck_ids: record.deck_ids,
    queue: record.queue,
    entries: record.entries,
    sides: record.sides,
    closed: record.closed,
    completed: !isServing(record),
    score: record.score,
    loadout: [...record.loadout],
    hand: record.hand,
    target: record.target ?? undefined,
    dealt: record.dealt
  }
}

export function parseSnapshot(value: unknown): PersistedSession | undefined {
  if (!isObject(value)) return undefined

  const { version, session_id, deck_ids, queue, entries, sides, closed, completed } = value

  if (version !== SNAPSHOT_VERSION || typeof session_id !== 'string') return undefined
  if (!isIdList(deck_ids) || !isIdList(queue) || !isObject(sides) || Array.isArray(sides))
    return undefined
  if (typeof closed !== 'boolean' || typeof completed !== 'boolean') return undefined
  if (!Array.isArray(entries) || !entries.every(isEntry)) return undefined

  const snapshot: PersistedSession = {
    version,
    session_id,
    deck_ids,
    queue,
    entries: entries.map(withRetrievability),
    sides: parsedSides(sides),
    closed,
    completed
  }
  const score = parsedScore(value.score)

  if (score) snapshot.score = score
  if (Array.isArray(value.loadout))
    snapshot.loadout = knownKeys(value.loadout).slice(0, LOADOUT_SLOTS)

  const hand = parsedHand(value.hand)

  if (hand) snapshot.hand = hand

  const dealt = parsedDealt(value.dealt)

  if (dealt) snapshot.dealt = dealt

  const target = parsedTarget(value.target)

  return { ...snapshot, ...target }
}

export function restoreInputOf(
  snapshot: PersistedSession,
  content: ReadonlyMap<number, Card>,
  now: Date
): RestoreInput {
  const queue = snapshot.queue.filter((id) => content.has(id))
  const entries = snapshot.entries.map((entry) => restoredEntry(entry, content, now))

  return {
    session_id: snapshot.session_id,
    deck_ids: snapshot.deck_ids,
    queue,
    entries,
    sides: snapshot.sides,
    closed: snapshot.closed,
    completed: snapshot.completed,
    score: snapshot.score,
    loadout: snapshot.loadout,
    hand: snapshot.hand,
    target: snapshot.target,
    dealt: snapshot.dealt
  }
}

function restoredEntry(
  entry: PersistedEntry,
  content: ReadonlyMap<number, Card>,
  now: Date
): ReviewEntry {
  const fetched = content.get(entry.card_id)

  if (entry.save !== 'saved' || !fetched) return entry

  const review = fetched.review ?? (createEmptyCard(now) as Review)

  return { ...entry, review }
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

  return measures.every(isFiniteNumber) && typeof is_new === 'boolean' && typeof foil === 'boolean'
}

function dealtCardOf({
  weight,
  difficulty_factor,
  before_interval,
  target_retention,
  is_new,
  foil
}: DealtCard): DealtCard {
  return { weight, difficulty_factor, before_interval, target_retention, is_new, foil }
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

  return history.map(withFoil)
}

function withFoil(entry: HistoryEntry): HistoryEntry {
  if (entry.kind !== 'answer') return entry

  return { ...entry, answer: { ...entry.answer, foil: entry.answer.foil === true } }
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
    isFoilFlag(value.foil)
  )
}

function isFoilFlag(value: unknown): boolean {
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
