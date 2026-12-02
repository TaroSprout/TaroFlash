import type { SaveReviewVars } from '@/api/reviews'
import type { CardReviewResult } from '@type/study-session'
import type { SessionFact } from './session-facts'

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

export type Answer = {
  card_id: number
  passed: boolean
  weight: number
}

export type StudyAwards = {
  pass_clips: number[]
  close_calls: number
  hot_streak: boolean
}

export type SessionRecord = {
  session_id: string
  deck_ids: number[]
  queue: number[]
  phase: SessionPhase
  entries: ReviewEntry[]
  answers: Answer[]
  sides: RolledSides
  closed: boolean
  awarded?: StudyAwards
}

export type SessionEffect =
  | { kind: 'save'; vars: SaveReviewVars }
  | { kind: 'notify-save-failed'; card_id: number }
  | { kind: 'hold'; ms: number }
  | { kind: 'flush'; deck_ids: number[] }
  | { kind: 'close'; session_id: string }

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
  awarded?: StudyAwards
  answers?: Answer[]
}
