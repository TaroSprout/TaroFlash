import { createEmptyCard } from 'ts-fsrs'
import type { PersistedSession } from '@/composables/study-session'
import type { CardReviewResult } from '@type/study-session'
import { durableResults } from './session-progress'
import type { RestoreInput, ReviewEntry, SessionRecord } from './session-record'

export function snapshotOf(record: SessionRecord): PersistedSession {
  return {
    session_id: record.session_id,
    deck_ids: record.deck_ids,
    card_ids: record.queue,
    results: durableResults(record),
    completed: record.phase === 'summary'
  }
}

export function restoreInputOf(
  snapshot: PersistedSession,
  content: ReadonlyMap<number, Card>,
  now: Date
): RestoreInput {
  const queue = snapshot.card_ids.filter((id) => content.has(id))
  const entries = snapshot.results.map((result) => savedEntry(result, content, now))

  return {
    session_id: snapshot.session_id,
    deck_ids: snapshot.deck_ids,
    queue,
    entries,
    completed: snapshot.completed
  }
}

function savedEntry(
  result: CardReviewResult,
  content: ReadonlyMap<number, Card>,
  now: Date
): ReviewEntry {
  const fetched = content.get(result.card_id)
  const review = fetched?.review ?? (createEmptyCard(now) as Review)

  return { card_id: result.card_id, result, review, save: 'saved' }
}
