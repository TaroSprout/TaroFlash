import type { MoonKey } from '@shared/moons'
import type {
  HandCharges,
  PayoutFiring,
  PowerUpState,
  ScoredAnswerFacts,
  SlottedKey
} from '@shared/powerups'

export type DealtCard = Omit<ScoredAnswerFacts, 'card_id' | 'passed'>

export type RoundScore = { points: number; fortune: number }

export type RoundAnswer = { card_id: number; passed: boolean }

export type RoundState = {
  score: RoundScore
  answers: readonly RoundAnswer[]
  powerups: PowerUpState | null
  dealt: Readonly<Record<number, DealtCard>>
  target: number
  tier: number
  boss: boolean
  moons: readonly MoonKey[]
  crossed_on: number | null
  ending: RoundEnding | null
}

export type RoundEnding = { played_out: boolean }

export type RoundDepth = Pick<RoundState, 'tier' | 'boss'>

export type RunDepth = { stage: number; tier: number }

export type DealtRun = RunDepth & { moons: readonly MoonKey[] }

export type Payout = { points: number; firings: readonly PayoutFiring[] }

export type ArrivalPreview = Payout & { card_id: number }

export type RoundLoadout = {
  equipped: readonly SlottedKey[]
  charges: HandCharges
}

export type RoundResult = {
  target: number
  score: number
  cleared: boolean
}
