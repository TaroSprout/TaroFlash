import type { MoonKey } from '@shared/moons'
import type { PayoutFiring } from '@shared/powerups'

export type CardReviewResult = {
  card_id: string
  deck_id?: string
  is_new: boolean
  before_interval: number
  after_interval: number
  lapses: number
  passed: boolean
  rating?: number
}

export type RoundScore = { points: number; fortune: number }

export type PayoutStep = { firing: PayoutFiring; total: RoundScore }

export type RoundResult = { target: number; score: number; cleared: boolean }

export type RunRound = { stage: number; score: number; target: number }

export type Run = {
  stage: number
  tier: number
  moons: readonly MoonKey[]
  rounds: readonly RunRound[]
}

export type RunClimb = Pick<Run, 'stage' | 'rounds'>

export type SwipeSignals = {
  crossed_fail: boolean | null
  velocity: number
  straightness: number
}

export type ReviewPlay = {
  think_ms: number
  answer_ms: number | null
  flip_backs: number
  help_used: boolean
  swipe: SwipeSignals | null
}
