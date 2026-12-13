import { POWER_UPS, type PowerUpKey } from '@shared/powerups'
import { lootOccasion } from '@shared/rewards'
import { isRoundCleared } from './round-clear'
import type { RoundEnding, RoundState } from './round-types'

export const LOOT_DROPS = { round: 1, boss: 2 } as const

const FNV_OFFSET = 0x811c9dc5

const FNV_PRIME = 0x01000193

const MULBERRY_STEP = 0x6d2b79f5

const UINT32_BITS = 32

const UINT32_RANGE = 2 ** UINT32_BITS

const MIX_SHIFTS = { first: 15, second: 7, last: 14 } as const

const MIX_ODD = 61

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
  const roll = unit(seed)
  const pick = Math.floor(roll * POWER_UPS.length)

  return POWER_UPS[pick].item.key
}

function unit(seed: string): number {
  const hash = fnv1a(seed)

  return mulberry32(hash) / UINT32_RANGE
}

function fnv1a(text: string): number {
  let hash = FNV_OFFSET

  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, FNV_PRIME)
  }

  return hash >>> 0
}

function mulberry32(seed: number): number {
  let t = (seed + MULBERRY_STEP) | 0
  t = Math.imul(t ^ (t >>> MIX_SHIFTS.first), t | 1)
  t ^= t + Math.imul(t ^ (t >>> MIX_SHIFTS.second), t | MIX_ODD)

  return (t ^ (t >>> MIX_SHIFTS.last)) >>> 0
}
