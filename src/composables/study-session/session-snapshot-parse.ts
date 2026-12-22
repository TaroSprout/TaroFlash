import { textDeckIds, withTextDeckId } from '@/utils/deck/text-ids'
import { isRoundAnswer, parseRound } from './round-parse'
import { SNAPSHOT_VERSION } from './session-snapshot'
import type { FaceSide, ReviewEntry, RolledSides, SaveStatus } from './session-record-types'
import type { PersistedSession } from './session-types'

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
  if (!isDeckIdList(deck_ids) || !isIdList(queue) || !isSideMap(sides)) return undefined
  if (typeof closed !== 'boolean' || typeof completed !== 'boolean') return undefined
  if (!Array.isArray(entries) || !entries.every(isEntry)) return undefined

  return {
    version,
    session_id,
    deck_ids: textDeckIds(deck_ids),
    queue,
    entries: entries.map(parsedEntry),
    sides: parsedSides(sides),
    closed,
    completed
  }
}

function isSideMap(value: unknown): value is Record<string, unknown> {
  return isObject(value) && !Array.isArray(value)
}

function parsedEntry({ retrievability, ...stored }: ReviewEntry): ReviewEntry {
  const result = withTextDeckId(stored.result)
  const entry = { ...stored, result }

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

function isEntry(value: unknown): value is ReviewEntry {
  if (!isObject(value)) return false

  const { card_id, result, review, prior, save } = value

  return (
    Number.isInteger(card_id) &&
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

function isDeckIdList(value: unknown): value is (string | number)[] {
  return Array.isArray(value) && value.every(isDeckId)
}

function isDeckId(value: unknown): value is string | number {
  return Number.isInteger(value) || (typeof value === 'string' && value !== '')
}

function isIdList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(Number.isInteger)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
