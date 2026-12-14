import type { PowerUpKey, Spend, SpendAt } from '@shared/powerups'
import type { StudyBonus } from '@shared/rewards'
import type { Payout, RoundStanding } from './round-types'

export type AwardFact =
  | { kind: 'bank-score'; key: StudyBonus['key']; clips: number }
  | { kind: 'spend'; key: PowerUpKey; at: SpendAt }
  | { kind: 'grant-loot'; key: PowerUpKey; index: number }

export type ScoredFact = {
  kind: 'scored'
  card_id: number
  passed: boolean
  payout: Payout
  standing: RoundStanding
}

export type SessionFact =
  | { kind: 'card-served'; card_id: number }
  | { kind: 'study-started'; card_id: number }
  | ScoredFact
  | AwardFact

const AWARD_KINDS: readonly string[] = [
  'bank-score',
  'spend',
  'grant-loot'
] satisfies readonly AwardFact['kind'][]

export function droppedOnServe<T>(held: T | null, facts: readonly SessionFact[]): T | null {
  if (!held || !facts.some((fact) => fact.kind === 'card-served')) return held

  return null
}

export function isAwardFact<T extends { kind: string }>(
  item: T
): item is Extract<T, { kind: AwardFact['kind'] }> {
  return AWARD_KINDS.includes(item.kind)
}

export function spendFact({ key, at }: Spend): AwardFact {
  return { kind: 'spend', key, at }
}
