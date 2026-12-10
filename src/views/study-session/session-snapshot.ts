import { createEmptyCard } from 'ts-fsrs'
import { SNAPSHOT_VERSION } from '@/composables/study-session'
import { isServing } from './session-progress'
import type { RestoreInput, ReviewEntry, SessionRecord } from './session-record-types'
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
