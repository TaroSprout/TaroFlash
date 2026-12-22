import type { HandKey } from '@shared/powerups'
import type { RoundState } from './round-types'
import type { SaveReviewVars } from '@/api/reviews'
import type { CardReviewResult, RoundResult } from '@type/study-session'
import type { SessionFact } from './session-facts'

export type SessionPhase = 'cover' | 'studying' | 'ending' | 'summary'

export type SaveStatus = 'pending' | 'saved' | 'failed'

export type FaceSide = 'front' | 'back'

export type RolledSides = Readonly<Record<string, FaceSide>>

export type ReviewEntry = {
  card_id: string
  result: CardReviewResult
  review: Review
  prior: Review
  save: SaveStatus
  retrievability?: number
}

export type SessionRecord = {
  session_id: string
  deck_ids: string[]
  queue: string[]
  phase: SessionPhase
  entries: ReviewEntry[]
  sides: RolledSides
  closed: boolean
  round: RoundState
}

export type SessionEffect =
  | { kind: 'save'; vars: SaveReviewVars }
  | { kind: 'notify-save-failed'; card_id: string }
  | { kind: 'hold'; ms: number }
  | { kind: 'flush'; deck_ids: string[] }
  | { kind: 'close'; session_id: string }
  | { kind: 'roll-power-up'; key: HandKey; card_id: string; count: number }
  | { kind: 'record-round'; session_id: string; round: RoundResult }

export type Transition = {
  record: SessionRecord
  effects: SessionEffect[]
  facts: SessionFact[]
}

export type SessionStep = (record: SessionRecord) => Transition

export type SeedInput = {
  session_id: string
  deck_ids: string[]
  queue: string[]
  sides: RolledSides
  round: RoundState
}

export type RestoreInput = SeedInput & {
  entries: ReviewEntry[]
  closed: boolean
  completed: boolean
}
