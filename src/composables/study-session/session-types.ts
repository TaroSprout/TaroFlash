import type { ReviewLog } from 'ts-fsrs'
import type { MoonKey } from '@shared/moons'
import type { HandKey, PlayAct } from '@shared/powerups'
import type { RoundLoadout, RoundState } from './round-types'
import type { CardReviewResult, ReviewPlay, RunClimb } from '@type/study-session'
import type { SNAPSHOT_VERSION } from './session-snapshot'
import type { SessionFact } from './session-facts'
import type { RolledSides, SaveStatus, SessionEffect, SessionRecord } from './session-record-types'

export type ScheduledGrade = {
  result: CardReviewResult
  review: Review
  prior: Review
  log: ReviewLog
  retrievability?: number
  play: ReviewPlay | null
}

export type QueueSeed = {
  session_id: string
  cards: Card[]
  sides: RolledSides
  tier: number
  moons: readonly MoonKey[]
}

export type PersistedSession = Pick<
  SessionRecord,
  'session_id' | 'deck_ids' | 'queue' | 'entries' | 'sides' | 'closed'
> & {
  version: typeof SNAPSHOT_VERSION
  completed: boolean
  round: RoundState
}

type Boot = {
  deck_ids: string[]
  attempt: number
  decks: readonly SessionDeck[]
  climb: RunClimb
  pending_restore?: PersistedSession
}

export type StudySession =
  | ({ status: 'loading' } & Boot)
  | ({ status: 'load-failed' } & Boot)
  | {
      status: 'live'
      record: SessionRecord
      cards: ReadonlyMap<string, Card>
      decks: readonly SessionDeck[]
      climb: RunClimb
      saving: boolean
    }
  | { status: 'released' }

export type DomainSettlement =
  | { type: 'opened'; deck_ids: string[]; stored: unknown }
  | {
      type: 'bootstrap-loaded'
      attempt: number
      decks: SessionDeck[]
      climb: RunClimb
      draft: QueueSeed
      at: Date
    }
  | { type: 'restore-loaded'; attempt: number; cards: Card[]; at: Date }
  | { type: 'load-failed'; attempt: number }
  | { type: 'retried' }
  | { type: 'save-settled'; card_id: string; outcome: Exclude<SaveStatus, 'pending'> }
  | { type: 'hold-expired' }
  | { type: 'close-confirmed'; session_id: string }
  | { type: 'card-save-settled'; card_id: string; values: Partial<Card>; ok: boolean }
  | { type: 'delete-settled'; card_ids: string[]; ok: boolean }
  | { type: 'power-up-rolled'; key: HandKey; card_id: string; rolls: readonly number[] }

export type SessionRequest =
  | { type: 'started'; powerups: RoundLoadout }
  | { type: 'graded'; scheduled: ScheduledGrade }
  | { type: 'left' }
  | { type: 'next-round' }
  | { type: 'card-save-requested'; card_id: string; values: Partial<Card> }
  | { type: 'delete-requested'; card_ids: string[] }
  | { type: 'card-removed'; card_id: string }
  | { type: 'power-up'; act: PlayAct }

export type SessionEvent = DomainSettlement | SessionRequest

export type RoundEffect = Extract<SessionEffect, { kind: 'record-round' }>

export type BootEffect =
  | { kind: 'fetch-bootstrap'; attempt: number; deck_ids: string[] }
  | { kind: 'fetch-cards'; attempt: number; card_ids: string[] }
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
