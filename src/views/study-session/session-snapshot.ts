import { createEmptyCard } from 'ts-fsrs'
import {
  SNAPSHOT_VERSION,
  type PersistedEntry,
  type PersistedSession
} from '@/composables/study-session'
import { queuedEntries } from './session-progress'
import type { RestoreInput, ReviewEntry, SessionRecord } from './session-record'

export function snapshotOf(record: SessionRecord): PersistedSession {
  return {
    version: SNAPSHOT_VERSION,
    session_id: record.session_id,
    deck_ids: record.deck_ids,
    queue: record.queue,
    entries: queuedEntries(record),
    sides: {},
    closed: false,
    completed: record.phase === 'summary'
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
    completed: snapshot.completed
  }
}

function restoredEntry(
  entry: PersistedEntry,
  content: ReadonlyMap<number, Card>,
  now: Date
): ReviewEntry {
  if (entry.save !== 'saved') return entry

  const fetched = content.get(entry.card_id)
  const review = fetched?.review ?? (createEmptyCard(now) as Review)

  return { ...entry, review }
}
