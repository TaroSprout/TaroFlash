import type { ReviewLog } from 'ts-fsrs'
import type { SlottedKey } from '@shared/powerups'
import type { SessionScore } from '@shared/rewards'
import type { CardReviewResult } from '@type/study-session'
import type { SNAPSHOT_VERSION } from '@/composables/study-session'
import type { AwardFact, SessionFact } from './session-facts'
import type { RolledSides, SaveStatus, SessionEffect, SessionRecord } from './session-record-types'

export type ScheduledGrade = {
  result: CardReviewResult
  review: Review
  prior: Review
  log: ReviewLog
  retrievability?: number
  weight: number
}

export type QueueSeed = { session_id: string; cards: Card[]; sides: RolledSides }

export type PersistedSession = Pick<
  SessionRecord,
  'session_id' | 'deck_ids' | 'queue' | 'entries' | 'sides' | 'closed'
> & {
  version: typeof SNAPSHOT_VERSION
  completed: boolean
  score?: SessionScore
  loadout?: SlottedKey[]
}

type Boot = {
  deck_ids: number[]
  attempt: number
  decks: readonly SessionDeck[]
  pending_restore?: PersistedSession
}

export type StudySession =
  | ({ status: 'loading' } & Boot)
  | ({ status: 'load-failed' } & Boot)
  | {
      status: 'live'
      record: SessionRecord
      cards: ReadonlyMap<number, Card>
      decks: readonly SessionDeck[]
      saving: boolean
    }
  | { status: 'released' }

type DomainSettlement =
  | { type: 'opened'; deck_ids: number[]; stored: unknown }
  | {
      type: 'bootstrap-loaded'
      attempt: number
      decks: SessionDeck[]
      draft: QueueSeed
      at: Date
    }
  | { type: 'restore-loaded'; attempt: number; cards: Card[]; rolls: number[]; at: Date }
  | { type: 'load-failed'; attempt: number }
  | { type: 'retried' }
  | {
      type: 'save-settled'
      card_id: number
      outcome: Exclude<SaveStatus, 'pending'>
      roll: number
    }
  | { type: 'hold-expired' }
  | { type: 'close-confirmed' }
  | { type: 'card-save-settled'; card_id: number; values: Partial<Card>; ok: boolean }
  | { type: 'delete-settled'; card_ids: number[]; ok: boolean }

export type SessionRequest =
  | { type: 'started'; loadout: readonly SlottedKey[] }
  | { type: 'graded'; scheduled: ScheduledGrade; rewarding: boolean }
  | { type: 'left' }
  | { type: 'exited' }
  | { type: 'card-save-requested'; card_id: number; values: Partial<Card> }
  | { type: 'delete-requested'; card_ids: number[] }
  | { type: 'card-removed'; card_id: number }

export type SessionEvent = DomainSettlement | SessionRequest

export type PromptAnswer =
  | { type: 'delete-confirmed'; card_ids: number[] }
  | { type: 'cards-moved'; card_ids: number[]; deck_id: number }

export type LoadoutSettled = { type: 'loadout-settled' }

export type SessionSettlement = DomainSettlement | PromptAnswer | LoadoutSettled

export type AwardEffect = AwardFact & { session_id: string }

export type BankEffect = Extract<AwardEffect, { kind: 'bank-score' }>

export type SpendEffect = Extract<AwardEffect, { kind: 'spend-charges' }>

export type LoadoutWaitEffect = { kind: 'await-loadout' }

export type BootEffect =
  | { kind: 'fetch-bootstrap'; attempt: number; deck_ids: number[] }
  | { kind: 'fetch-cards'; attempt: number; card_ids: number[]; roll_count: number }
  | { kind: 'notify-load-failed' }
  | { kind: 'clear-snapshot' }
  | { kind: 'exit' }

type CardWriteEffect =
  | { kind: 'save-card'; card: Card; values: Partial<Card> }
  | { kind: 'delete-cards'; cards: Card[] }

export type StudyEffect =
  | SessionEffect
  | { kind: 'persist'; snapshot: PersistedSession }
  | CardWriteEffect
  | BootEffect

export type SessionTransition = {
  state: StudySession
  effects: StudyEffect[]
  facts: SessionFact[]
}
