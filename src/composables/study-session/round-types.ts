import type { CardTrait } from '@shared/card-traits'
import type { MoonKey } from '@shared/moons'
import type { HandCharges, PowerUpState, ScoredAnswerFacts, SlottedKey } from '@shared/powerups'
import type { PayoutStep, RoundScore } from '@type/study-session'

export type DealtCard = Omit<ScoredAnswerFacts, 'card_id' | 'passed'>

export type CardTraits = Readonly<Record<number, readonly CardTrait[]>>

export type RoundStanding = RoundScore & { target: number; score: number; reached: boolean }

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

export type Payout = {
  points: number
  steps: readonly PayoutStep[]
  total: RoundScore
}

export type ArrivalPreview = Payout & { card_id: number }

export type RoundLoadout = {
  equipped: readonly SlottedKey[]
  charges: HandCharges
}
