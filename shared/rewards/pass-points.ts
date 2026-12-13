import { FOIL_POINTS_FACTOR } from './card-mods.ts'
import { unitOf } from './unit.ts'

export type PassForecast = { risk: number; hardness: number; foil: boolean }

export const POINTS_PER_PASS = 50
export const NEW_CARD_ROUND_RECALL = 0.5
export const NEW_CARD_RISK_RECALL = 0.75
export const RISK_RECALL_CEILING = 0.95
export const RISK_RECALL_FLOOR = 0.3

export function roundRecall(recall: number | undefined): number {
  return unitOf(knownRecall(recall) ?? NEW_CARD_ROUND_RECALL)
}

export function passRisk(recall: number | undefined): number {
  const chance = knownRecall(recall) ?? NEW_CARD_RISK_RECALL
  const span = RISK_RECALL_CEILING - RISK_RECALL_FLOOR

  return unitOf((RISK_RECALL_CEILING - chance) / span)
}

export function basePoints({ risk, hardness }: Pick<PassForecast, 'risk' | 'hardness'>): number {
  return POINTS_PER_PASS * (1 + risk + hardness)
}

export function foilFactor({ foil }: Pick<PassForecast, 'foil'>): number {
  return foil ? FOIL_POINTS_FACTOR : 1
}

export function passPoints(card: PassForecast): number {
  return basePoints(card) * foilFactor(card)
}

function knownRecall(recall: number | undefined): number | undefined {
  return recall !== undefined && Number.isFinite(recall) ? recall : undefined
}
