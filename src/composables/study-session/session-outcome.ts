import type { AwardableMoonKey } from '@shared/moons'
import type { PowerUpKey, Spend } from '@shared/powerups'
import type { StudyBonus } from '@shared/rewards'
import type { RoundResult } from '@type/study-session'
import { finishRound } from './round'
import { roundLoot } from './round-loot'
import { roundMoonPack } from './round-moon-pack'
import type { RoundEnding } from './round-types'
import type { SessionRecord } from './session-record-types'

export type RoundOutcome = {
  result: RoundResult
  bonuses: readonly StudyBonus[]
  spends: readonly Spend[]
  loot: readonly PowerUpKey[]
  moon_pack: readonly AwardableMoonKey[]
}

export function outcomeOf(record: SessionRecord): RoundOutcome | null {
  const { ending } = record.round

  return ending && settledOutcome(record, ending)
}

export function settledOutcome(
  { session_id, round }: SessionRecord,
  ending: RoundEnding
): RoundOutcome {
  const { result, bonuses, spends } = finishRound(round, ending)
  const loot = roundLoot(session_id, round, ending)
  const moon_pack = roundMoonPack(session_id, round, ending)

  return { result, bonuses, spends, loot, moon_pack }
}
