import { useSessionRef } from '@/composables/storage'
import type { CardReviewResult } from '@type/study-session'

const STORAGE_KEY = 'study-session'

export type PersistedRewards = {
  pass_card_ids?: number[]
  close_call_card_ids?: number[]
  hot_streak_run?: number
  hot_streak_paid?: boolean
}

export type PersistedSession = {
  session_id: string
  deck_ids: number[]
  card_ids: number[]
  results: CardReviewResult[]
  completed: boolean
  rewards?: PersistedRewards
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
    typeof snapshot.session_id === 'string' &&
    Array.isArray(snapshot.deck_ids) &&
    Array.isArray(snapshot.card_ids) &&
    Array.isArray(snapshot.results) &&
    typeof snapshot.completed === 'boolean'
  )
}

function idList(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined

  return value.every((id) => typeof id === 'number') ? value : undefined
}

export function readPersistedRewards(value: unknown): PersistedRewards {
  if (!value || typeof value !== 'object') return {}

  const slice = value as Record<string, unknown>
  const { hot_streak_run, hot_streak_paid } = slice

  return {
    pass_card_ids: idList(slice.pass_card_ids),
    close_call_card_ids: idList(slice.close_call_card_ids),
    hot_streak_run: typeof hot_streak_run === 'number' ? hot_streak_run : undefined,
    hot_streak_paid: typeof hot_streak_paid === 'boolean' ? hot_streak_paid : undefined
  }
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
