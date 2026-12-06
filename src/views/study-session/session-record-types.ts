import type { AnswerFacts, HandCharges, HandKey, HistoryEntry, SlottedKey } from '@shared/powerups'
import type { SaveReviewVars } from '@/api/reviews'
import type { CardReviewResult } from '@type/study-session'
import type { SessionFact } from './session-facts'

export type ScoredAnswer = AnswerFacts & {
  card_id: number
  weight: number
  difficulty_factor: number
}

export type Firing = {
  card_id: number
  key: SlottedKey
}

export type SessionScore = {
  points: number
  fortune: number
  scored: readonly number[]
  firings: readonly Firing[]
  history: readonly HistoryEntry[]
}

export type SessionPhase = 'cover' | 'studying' | 'ending' | 'summary'

export type SaveStatus = 'pending' | 'saved' | 'failed'

export type FaceSide = 'front' | 'back'

export type RolledSides = Readonly<Record<number, FaceSide>>

export type ReviewEntry = {
  card_id: number
  result: CardReviewResult
  review: Review
  prior: Review
  save: SaveStatus
  retrievability?: number
}

export type HandOffer = {
  key: HandKey
  card_id: number
  offered: readonly number[]
  open: boolean
}

export type HandState = {
  charges: HandCharges
  played: readonly HandKey[]
  offer: HandOffer | null
}

export type SessionRecord = {
  session_id: string
  deck_ids: number[]
  queue: number[]
  phase: SessionPhase
  entries: ReviewEntry[]
  score: SessionScore
  sides: RolledSides
  closed: boolean
  loadout: readonly SlottedKey[]
  hand?: HandState
}

export type SessionEffect =
  | { kind: 'save'; vars: SaveReviewVars }
  | { kind: 'notify-save-failed'; card_id: number }
  | { kind: 'hold'; ms: number }
  | { kind: 'flush'; deck_ids: number[] }
  | { kind: 'close'; session_id: string }
  | { kind: 'deal-offer'; key: HandKey; card_id: number; count: number }

export type Transition = {
  record: SessionRecord
  effects: SessionEffect[]
  facts: SessionFact[]
}

export type SessionStep = (record: SessionRecord) => Transition

export type SeedInput = {
  session_id: string
  deck_ids: number[]
  queue: number[]
  sides: RolledSides
}

export type RestoreInput = SeedInput & {
  entries: ReviewEntry[]
  closed: boolean
  completed: boolean
  rolls: number[]
  score?: SessionScore
  loadout?: SlottedKey[]
  hand?: HandState
}
