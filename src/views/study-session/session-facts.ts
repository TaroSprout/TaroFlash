import type { PowerUpKey } from '@shared/powerups'

export type AwardFact =
  | { kind: 'bank-score'; clips: number; recover: boolean }
  | { kind: 'spend-charges'; keys: readonly PowerUpKey[]; recover: boolean }

export type SessionFact = { kind: 'card-served'; card_id: number } | AwardFact

const AWARD_KINDS: readonly string[] = [
  'bank-score',
  'spend-charges'
] satisfies readonly AwardFact['kind'][]

export function isAwardFact<T extends { kind: string }>(
  item: T
): item is Extract<T, { kind: AwardFact['kind'] }> {
  return AWARD_KINDS.includes(item.kind)
}
