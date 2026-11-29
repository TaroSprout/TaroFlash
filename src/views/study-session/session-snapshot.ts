import { createEmptyCard } from 'ts-fsrs'
import {
  SNAPSHOT_VERSION,
  type PersistedEntry,
  type PersistedSession
} from '@/composables/study-session'
import type {
  Answer,
  FaceSide,
  RestoreInput,
  ReviewEntry,
  RolledSides,
  SessionRecord
} from './session-record'
import type { StudyAwards } from './session-rewards'

export function snapshotOf(record: SessionRecord): PersistedSession {
  return {
    version: SNAPSHOT_VERSION,
    session_id: record.session_id,
    deck_ids: record.deck_ids,
    queue: record.queue,
    entries: record.entries,
    sides: record.sides,
    closed: record.closed,
    completed: isFinished(record),
    awarded: record.awarded,
    answers: record.answers
  }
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
    sides: restoredSides(snapshot.sides),
    closed: snapshot.closed,
    completed: snapshot.completed,
    awarded: restoredAwards(snapshot.awarded),
    answers: restoredAnswers(snapshot.answers)
  }
}

function restoredEntry(
  entry: PersistedEntry,
  content: ReadonlyMap<number, Card>,
  now: Date
): ReviewEntry {
  const kept = withRetrievability(entry)
  const fetched = content.get(entry.card_id)

  if (entry.save !== 'saved' || !fetched) return kept

  const review = fetched.review ?? (createEmptyCard(now) as Review)

  return { ...kept, review }
}

function withRetrievability({ retrievability, ...entry }: PersistedEntry): ReviewEntry {
  if (typeof retrievability !== 'number') return entry

  return { ...entry, retrievability }
}

function restoredSides(sides: PersistedSession['sides']): RolledSides {
  const restored: Record<number, FaceSide> = {}

  for (const [key, side] of Object.entries(sides)) {
    const card_id = Number(key)

    if (Number.isInteger(card_id) && isFaceSide(side)) restored[card_id] = side
  }

  return restored
}

function restoredAwards(awarded: unknown): StudyAwards | undefined {
  if (!awarded || typeof awarded !== 'object') return undefined

  const { pass_clips, close_calls, hot_streak } = awarded as Record<string, unknown>
  const clips_valid = Array.isArray(pass_clips) && pass_clips.every(Number.isInteger)

  if (!clips_valid || !Number.isInteger(close_calls) || typeof hot_streak !== 'boolean')
    return undefined

  return { pass_clips, close_calls: close_calls as number, hot_streak }
}

function restoredAnswers(answers: unknown): Answer[] | undefined {
  if (!Array.isArray(answers) || !answers.every(isAnswer)) return undefined

  return answers.map(({ card_id, passed }) => ({ card_id, passed }))
}

function isAnswer(value: unknown): value is Answer {
  if (!value || typeof value !== 'object') return false

  const { card_id, passed } = value as Record<string, unknown>

  return Number.isInteger(card_id) && typeof passed === 'boolean'
}

function isFaceSide(value: unknown): value is FaceSide {
  return value === 'front' || value === 'back'
}

function isFinished(record: SessionRecord): boolean {
  return record.phase === 'ending' || record.phase === 'summary'
}
