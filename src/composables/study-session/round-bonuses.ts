import { bonusClips, studyBonuses, type StudyBonus } from '@shared/rewards'
import { isCleanSweep } from './round-clear'
import { roundResult } from './round-target'
import type { RoundEnding, RoundState } from './round-types'

export function clearTierOf(round: RoundState): number {
  return round.boss ? round.tier + 1 : round.tier
}

export function roundBonuses(round: RoundState, ending: RoundEnding): StudyBonus[] {
  const result = roundResult({ target: round.target, ...round.score })
  const moments = {
    clear_tier: clearTierOf(round),
    clean_sweep: isCleanSweep(round, ending),
    last_card: isLastCard(round, ending),
    best_synergy: bestSynergyOf(round)
  }

  return studyBonuses(result, moments)
}

export function roundClips(round: RoundState, ending: RoundEnding): number {
  const bonuses = roundBonuses(round, ending)

  return bonusClips(bonuses)
}

function isLastCard(round: RoundState, { played_out }: RoundEnding): boolean {
  const last = round.answers.at(-1)

  if (!played_out || !last?.passed) return false

  return round.crossed_on === last.card_id
}

function bestSynergyOf(round: RoundState): number {
  const firings = round.powerups?.firings ?? []
  const keys_by_card = new Map<number, Set<string>>()

  for (const { card_id, key } of firings) {
    const keys = keys_by_card.get(card_id) ?? new Set<string>()

    keys.add(key)
    keys_by_card.set(card_id, keys)
  }

  const counts = [...keys_by_card.values()].map((keys) => keys.size)

  return Math.max(0, ...counts)
}
