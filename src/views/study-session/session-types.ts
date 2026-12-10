import type { ReviewLog } from 'ts-fsrs'
import type { HandCharges, HandKey, SlottedKey } from '@shared/powerups'
import type { CardReviewResult } from '@type/study-session'
import type { SNAPSHOT_VERSION } from '@/composables/study-session'
import type { AwardFact, SessionFact } from './session-facts'
import type {
  DealtCard,
  HandState,
  RolledSides,
  SaveStatus,
  SessionEffect,
  SessionRecord,
  SessionScore
} from './session-record-types'

export type ScheduledGrade = {
  result: CardReviewResult
  review: Review
  prior: Review
  log: ReviewLog
  retrievability?: number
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
  hand?: HandState
  target?: number
  dealt?: Readonly<Record<number, DealtCard>>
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
  | { type: 'restore-loaded'; attempt: number; cards: Card[]; at: Date }
  | { type: 'load-failed'; attempt: number }
  | { type: 'retried' }
  | { type: 'save-settled'; card_id: number; outcome: Exclude<SaveStatus, 'pending'> }
  | { type: 'hold-expired' }
  | { type: 'close-confirmed' }
  | { type: 'card-save-settled'; card_id: number; values: Partial<Card>; ok: boolean }
  | { type: 'delete-settled'; card_ids: number[]; ok: boolean }
  | { type: 'offer-dealt'; key: HandKey; card_id: number; rolls: readonly number[] }

export type SessionRequest =
  | { type: 'started'; loadout: readonly SlottedKey[]; charges: HandCharges }
  | { type: 'graded'; scheduled: ScheduledGrade }
  | { type: 'left' }
  | { type: 'exited' }
  | { type: 'card-save-requested'; card_id: number; values: Partial<Card> }
  | { type: 'delete-requested'; card_ids: number[] }
  | { type: 'card-removed'; card_id: number }
  | { type: 'hand-played'; key: HandKey }
  | { type: 'offer-picked'; card_id: number }
  | { type: 'offer-cancelled' }

export type SessionEvent = DomainSettlement | SessionRequest

export type PromptAnswer =
  | { type: 'delete-confirmed'; card_ids: number[] }
  | { type: 'cards-moved'; card_ids: number[]; deck_id: number }

export type LoadoutSettled = { type: 'loadout-settled' }

export type PayoutInput =
  | { type: 'payout-filled'; award_count: number }
  | { type: 'payout-dealt' }
  | { type: 'payout-settled' }

export type ScoreInput = { type: 'score-swept' } | { type: 'score-banked' }

export type SessionSettlement = DomainSettlement | PromptAnswer | LoadoutSettled

export type AwardEffect = AwardFact & { session_id: string }

export type BankEffect = Extract<AwardEffect, { kind: 'bank-score' }>

export type SpendEffect = Extract<AwardEffect, { kind: 'spend-charges' }>

export type PlayEffect = Extract<AwardEffect, { kind: 'spend-play' }>

export type RoundEffect = Extract<SessionEffect, { kind: 'record-round' }>

export type LoadoutWaitEffect = { kind: 'await-loadout' }

export type BootEffect =
  | { kind: 'fetch-bootstrap'; attempt: number; deck_ids: number[] }
  | { kind: 'fetch-cards'; attempt: number; card_ids: number[] }
  | { kind: 'notify-load-failed' }
  | { kind: 'clear-snapshot' }
  | { kind: 'exit' }
  | { kind: 'warm-covers'; paths: string[] }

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
