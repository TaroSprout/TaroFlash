import { bonusClips, studyBonuses, type StudyBonus } from '@shared/rewards'
import { roundResult } from './target.ts'
import type { RoundState } from './types.ts'

export function clearTierOf(round: RoundState): number {
  return round.boss ? round.tier + 1 : round.tier
}

export function roundBonuses(round: RoundState): StudyBonus[] {
  const result = roundResult({ target: round.target, ...round.score })
  const clear_tier = clearTierOf(round)

  return studyBonuses(result, clear_tier)
}

export function roundClips(round: RoundState): number {
  const bonuses = roundBonuses(round)

  return bonusClips(bonuses)
}
