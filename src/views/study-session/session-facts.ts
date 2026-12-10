import type { HandKey, PowerUpKey } from '@shared/powerups'

export type AwardFact =
  | { kind: 'bank-score'; clips: number }
  | { kind: 'spend-charges'; keys: readonly PowerUpKey[] }
  | { kind: 'spend-play'; key: HandKey; play: number }

export type SessionFact =
  | { kind: 'card-served'; card_id: number }
  | { kind: 'study-started'; card_id: number }
  | { kind: 'score-moved' }
  | AwardFact

const AWARD_KINDS: readonly string[] = [
  'bank-score',
  'spend-charges',
  'spend-play'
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
