import type { SaveReviewVars } from '@/api/reviews'
import type { SaveStatus } from './session-record'
import type { AwardEffect } from './session-rewards'
import type { PersistedSession } from './session-snapshot'

export type SessionPorts = {
  api: {
    saveReview(vars: SaveReviewVars): Promise<Exclude<SaveStatus, 'pending'>>
    flushDeckReviews(deck_ids: number[]): void
    closeSession(session_id: string): Promise<void>
  }
  storage: { write(snapshot: PersistedSession): void; clear(): void }
  clock: { after(ms: number, fn: () => void): () => void }
  random: { next(): number }
  rewards: { award(effect: AwardEffect): void }
  notices: { saveFailed(): void; loadFailed(retry: () => void): void }
  host: { exit(): void }
}
