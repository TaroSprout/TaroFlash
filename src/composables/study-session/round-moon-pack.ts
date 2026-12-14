import { AWARDABLE_MOONS, type AwardableMoonKey } from '@shared/moons'
import { isRoundCleared } from './round-clear'
import type { RoundEnding, RoundState } from './round-types'
import { seededIndex } from './seeded-roll'

export const MOON_PACK_SIZE = 3

export function roundMoonPack(
  session_id: string,
  round: RoundState,
  ending: RoundEnding
): AwardableMoonKey[] {
  if (!round.boss || !isRoundCleared(round, ending)) return []

  return drawPack(session_id)
}

function drawPack(session_id: string): AwardableMoonKey[] {
  const pool = AWARDABLE_MOONS.map((moon) => moon.key)

  return Array.from({ length: MOON_PACK_SIZE }, (_, index) => {
    const pick = seededIndex(`session:${session_id}:moon:${index}`, pool.length)

    return pool.splice(pick, 1)[0]
  })
}
