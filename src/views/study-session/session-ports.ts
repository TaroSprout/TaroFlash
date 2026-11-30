import type { SaveReviewVars } from '@/api/reviews'
import type { SaveStatus } from './session-record'
import type { AwardEffect } from './session-rewards'
import type { PersistedSession } from './session-snapshot'

export type SessionBootstrap = { decks: SessionDeck[]; cards: Card[] }

export type SessionPorts = {
  api: {
    fetchBootstrap(deck_ids: number[]): Promise<SessionBootstrap>
    fetchCards(card_ids: number[]): Promise<Card[]>
    saveReview(vars: SaveReviewVars): Promise<Exclude<SaveStatus, 'pending'>>
    flushDeckReviews(deck_ids: number[]): void
    closeSession(session_id: string): Promise<void>
    saveCard(card: Card, values: Partial<Card>): Promise<unknown>
    deleteCards(cards: Card[]): Promise<void>
  }
  storage: { read(): unknown; write(snapshot: PersistedSession): void; clear(): void }
  clock: { now(): Date; after(ms: number, fn: () => void): () => void }
  random: { next(): number; uuid(): string }
  prefs: { ordering(): MultiDeckOrdering }
  rewards: { enabled(): boolean; award(effect: AwardEffect): void }
  notices: {
    saveFailed(): void
    loadFailed(retry: () => void): void
    cardSaveFailed(): void
    deleteFailed(): void
  }
  host: { exit(): void }
}
