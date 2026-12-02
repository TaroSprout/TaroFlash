import { createEmptyCard } from 'ts-fsrs'
import { SNAPSHOT_VERSION } from '@/composables/study-session'
import { isServing } from './session-progress'
import type {
  Answer,
  FaceSide,
  RestoreInput,
  ReviewEntry,
  RolledSides,
  SaveStatus,
  SessionRecord,
  StudyAwards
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
    awarded: record.awarded,
    answers: record.answers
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
  const awarded = parsedAwards(value.awarded)
  const answers = parsedAnswers(value.answers)

  if (awarded) snapshot.awarded = awarded
  if (answers) snapshot.answers = answers

  return snapshot
}

export function restoreInputOf(
  snapshot: PersistedSession,
  content: ReadonlyMap<number, Card>,
  now: Date
): Omit<RestoreInput, 'rolls'> {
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
    awarded: snapshot.awarded,
    answers: snapshot.answers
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

function parsedAwards(awarded: unknown): StudyAwards | undefined {
  if (!isObject(awarded)) return undefined

  const { pass_clips, close_calls, hot_streak } = awarded

  if (!isIdList(pass_clips) || !Number.isInteger(close_calls) || typeof hot_streak !== 'boolean')
    return undefined

  return { pass_clips, close_calls: close_calls as number, hot_streak }
}

function parsedAnswers(answers: unknown): Answer[] | undefined {
  if (!Array.isArray(answers) || !answers.every(isWeightedAnswer)) return undefined

  return answers.map(({ card_id, passed, weight }) => ({ card_id, passed, weight }))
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

function isAnswer(value: unknown): value is Pick<Answer, 'card_id' | 'passed'> {
  return isObject(value) && Number.isInteger(value.card_id) && typeof value.passed === 'boolean'
}

function isWeightedAnswer(value: unknown): value is Answer {
  const weight = isObject(value) ? value.weight : undefined

  return isAnswer(value) && typeof weight === 'number' && Number.isFinite(weight)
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
