import type { Grade } from 'ts-fsrs'
import type { RoundLoadout } from '@shared/round'
import type { SaveReviewVars } from '@/api/reviews'
import type { SfxRole } from '@/sfx/roles'
import type { Run } from '@type/study-session'
import type { PathPlay, ScorePlay } from '../machine/screen-effects'
import type { SessionPrompts } from '../machine/session-prompts'
import type { SaveStatus, PersistedSession, RoundEffect } from '@/composables/study-session'
import type { BankEffect, GrantEffect, SpendEffect } from '../machine/machine-types'

export type SessionBootstrap = {
  decks: SessionDeck[]
  cards: Card[]
  top_up: Card[]
  run: Run
}

export type SessionPorts = {
  api: {
    fetchBootstrap(deck_ids: number[]): Promise<SessionBootstrap>
    fetchCards(card_ids: number[]): Promise<Card[]>
    saveReview(vars: SaveReviewVars): Promise<Exclude<SaveStatus, 'pending'>>
    flushDeckReviews(deck_ids: number[]): void
    closeSession(session_id: string): Promise<void>
    recordRound(effect: RoundEffect): Promise<void>
    saveCard(card: Card, values: Partial<Card>): Promise<unknown>
    deleteCards(cards: Card[]): Promise<void>
  }
  storage: { read(): unknown; write(snapshot: PersistedSession): void; clear(): void }
  clock: { now(): Date; after(ms: number, fn: () => void): () => void }
  random: { next(): number; uuid(): string }
  rewards: {
    powerUps(): RoundLoadout | null
    settled(): Promise<void>
    award(effect: BankEffect): void
    spend(effect: SpendEffect): void
    grant(effect: GrantEffect): void
  }
  notices: {
    saveFailed(): void
    loadFailed(retry: () => void): void
    cardSaveFailed(): void
    deleteFailed(): void
  }
  host: { exit(): void }
}

export type StudyPorts = SessionPorts & {
  card: { fling(grade: Grade): void }
  score: { play(play: ScorePlay): void }
  path: { play(play: PathPlay): void }
  sfx(id: SfxRole): void
  prompts: SessionPrompts
  covers: { warm(paths: readonly string[]): void }
}
