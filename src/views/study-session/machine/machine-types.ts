import type {
  AwardFact,
  DomainSettlement,
  StudyCard,
  StudyEffect
} from '@/composables/study-session'
import type { FlingEffect, PathEffect, ScoreEffect, SfxEffect } from './screen-effects'

export type PromptAnswer =
  | { type: 'delete-confirmed'; card_ids: number[] }
  | { type: 'cards-moved'; card_ids: number[]; deck_id: number }

export type LoadoutSettled = { type: 'loadout-settled' }

export type PayoutInput = { type: 'payout-dealt' }

export type ReturnInput =
  | { type: 'round-path-entered' }
  | { type: 'round-stamped' }
  | { type: 'round-shaken' }
  | { type: 'round-glided' }
  | { type: 'round-revealed' }

export type ScoreInput = { type: 'score-swept' } | { type: 'score-banked' }

export type SessionSettlement = DomainSettlement | PromptAnswer | LoadoutSettled

export type AwardEffect = AwardFact & { session_id: string }

export type BankEffect = Extract<AwardEffect, { kind: 'bank-score' }>

export type SpendEffect = Extract<AwardEffect, { kind: 'spend' }>

export type GrantEffect = Extract<AwardEffect, { kind: 'grant-loot' }>

export type LoadoutWaitEffect = { kind: 'await-loadout' }

export type MoveTargetPrompt = {
  kind: 'pick-move-target'
  cards: StudyCard[]
  source_deck_ids: number[]
  current_deck_id: number | undefined
}

export type PromptEffect = { kind: 'confirm-delete'; card_ids: number[] } | MoveTargetPrompt

export type InteractionEffect = FlingEffect | SfxEffect | ScoreEffect | PathEffect | PromptEffect

export type RunnerEffect = StudyEffect | AwardEffect | InteractionEffect | LoadoutWaitEffect

export type RunnerReport = SessionSettlement
