import { POWER_UPS, type PowerUpKey } from '@shared/powerups'
import { lootOccasion } from '@shared/rewards'
import { isRoundCleared } from './round-clear'
import type { RoundEnding, RoundState } from './round-types'
import { seededIndex } from './seeded-roll'

export const LOOT_DROPS = { round: 1, boss: 2 } as const

export function roundLoot(
  session_id: string,
  round: RoundState,
  ending: RoundEnding
): PowerUpKey[] {
  if (!isRoundCleared(round, ending)) return []

  const count = round.boss ? LOOT_DROPS.boss : LOOT_DROPS.round

  return Array.from({ length: count }, (_, index) => dropAt(session_id, index))
}

function dropAt(session_id: string, index: number): PowerUpKey {
  const seed = lootOccasion(session_id, index)
  const pick = seededIndex(seed, POWER_UPS.length)

  return POWER_UPS[pick].item.key
}
