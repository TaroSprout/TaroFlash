import { useSessionRef } from '@/composables/storage'
import type { CardReviewResult } from '@type/study-session'

const STORAGE_KEY = 'study-session'

export const SNAPSHOT_VERSION = 2

export type PersistedEntry = {
  card_id: number
  result: CardReviewResult
  review: Review
  prior: Review
  save: 'pending' | 'saved' | 'failed'
  retrievability?: number
}

type PersistedAnswer = {
  card_id: number
  passed: boolean
}

type PersistedAwards = {
  pass_clips: number[]
  close_calls: number
  hot_streak: boolean
}

export type PersistedSession = {
  version: typeof SNAPSHOT_VERSION
  session_id: string
  deck_ids: number[]
  queue: number[]
  entries: PersistedEntry[]
  sides: Record<number, 'front' | 'back'>
  closed: boolean
  completed: boolean
  awarded?: PersistedAwards
  answers?: PersistedAnswer[]
}

/**
 * Session-local (tab-scoped) snapshot used to resume a study session across a
 * page refresh. Only ids + review results are stored — display text and FSRS
 * preview data are re-fetched, not duplicated. Backed by `useSessionRef` so
 * assigning `.value` handles the JSON serialization/parsing.
 */
export function usePersistedSession() {
  return useSessionRef<PersistedSession | undefined>(STORAGE_KEY, undefined)
}

/** Narrow an unknown parsed snapshot to the current shape; reject stale ones. */
function isValidSnapshot(value: unknown): value is PersistedSession {
  if (!value || typeof value !== 'object') return false

  const snapshot = value as Record<string, unknown>
  return (
    snapshot.version === SNAPSHOT_VERSION &&
    typeof snapshot.session_id === 'string' &&
    Array.isArray(snapshot.deck_ids) &&
    Array.isArray(snapshot.queue) &&
    Array.isArray(snapshot.entries) &&
    isSidesMap(snapshot.sides) &&
    typeof snapshot.closed === 'boolean' &&
    typeof snapshot.completed === 'boolean'
  )
}

function isSidesMap(value: unknown): value is PersistedSession['sides'] {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * One-shot read, for call sites that don't need a live reactive ref. A snapshot
 * left by an older build (different shape) is cleared and treated as absent, so
 * a resume never rebuilds from a stale schema.
 */
export function readPersistedSession(): PersistedSession | undefined {
  const value = usePersistedSession().value

  if (value && isValidSnapshot(value)) return value

  if (value) clearPersistedSession()
  return undefined
}

export function clearPersistedSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}
