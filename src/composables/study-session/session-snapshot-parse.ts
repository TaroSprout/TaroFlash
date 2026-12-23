import { isStoredId } from '@shared/guards'
import { textDeckIds, withTextDeckId } from '@/utils/deck/text-ids'
import { isRoundAnswer, parseRound } from './round-parse'
import { SNAPSHOT_VERSION } from './session-snapshot'
import type { FaceSide, ReviewEntry, RolledSides, SaveStatus } from './session-record-types'
import type { PersistedSession } from './session-types'

type StoredId = string | number

type StoredEntry = Omit<ReviewEntry, 'card_id' | 'result'> & {
  card_id: StoredId
  result: Omit<ReviewEntry['result'], 'card_id'> & { card_id: StoredId }
}

export function parseSnapshot(value: unknown): PersistedSession | undefined {
  if (!isObject(value)) return undefined

  const snapshot = parsedCore(value)
  const round = parseRound(value.round)

  if (!snapshot || !round) return undefined

  return { ...snapshot, round }
}

function parsedCore(value: Record<string, unknown>): Omit<PersistedSession, 'round'> | undefined {
  const { version, session_id, deck_ids, queue, entries, sides, closed, completed } = value

  if (version !== SNAPSHOT_VERSION || typeof session_id !== 'string') return undefined
  if (!isIdList(deck_ids) || !isIdList(queue) || !isSideMap(sides)) return undefined
  if (typeof closed !== 'boolean' || typeof completed !== 'boolean') return undefined
  if (!Array.isArray(entries) || !entries.every(isEntry)) return undefined

  return {
    version,
    session_id,
    deck_ids: textDeckIds(deck_ids),
    queue: queue.map(String),
    entries: entries.map(parsedEntry),
    sides: parsedSides(sides),
    closed,
    completed
  }
}

function isSideMap(value: unknown): value is Record<string, unknown> {
  return isObject(value) && !Array.isArray(value)
}

function parsedEntry({ retrievability, ...stored }: StoredEntry): ReviewEntry {
  const card_id = String(stored.card_id)
  const result_card_id = String(stored.result.card_id)
  const result = withTextDeckId({ ...stored.result, card_id: result_card_id })
  const entry = { ...stored, card_id, result }

  if (typeof retrievability !== 'number') return entry

  return { ...entry, retrievability }
}

function parsedSides(sides: Record<string, unknown>): RolledSides {
  const parsed: Record<string, FaceSide> = {}

  for (const [card_id, side] of Object.entries(sides)) {
    if (isStoredId(card_id) && isFaceSide(side)) parsed[card_id] = side
  }

  return parsed
}

function isEntry(value: unknown): value is StoredEntry {
  if (!isObject(value)) return false

  const { card_id, result, review, prior, save } = value

  return (
    isStoredId(card_id) &&
    isRoundAnswer(result) &&
    isObject(review) &&
    isObject(prior) &&
    isSaveStatus(save)
  )
}

function isSaveStatus(value: unknown): value is SaveStatus {
  return value === 'pending' || value === 'saved' || value === 'failed'
}

function isFaceSide(value: unknown): value is FaceSide {
  return value === 'front' || value === 'back'
}

function isIdList(value: unknown): value is StoredId[] {
  return Array.isArray(value) && value.every(isStoredId)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
