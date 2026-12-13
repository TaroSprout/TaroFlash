import type { PowerUpKey, Spend } from '@shared/powerups'
import type { StudyBonus } from '@shared/rewards'
import type { RoundResult } from '@type/study-session'
import { finishRound } from './round'
import { roundLoot } from './round-loot'
import { roundResult } from './round-target'
import type { RoundEnding } from './round-types'
import type { SessionRecord } from './session-record-types'

export type RoundOutcome = {
  result: RoundResult
  reached_target: boolean
  bonuses: readonly StudyBonus[]
  spends: readonly Spend[]
  loot: readonly PowerUpKey[]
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
  const { cleared: reached_target } = roundResult({ target: round.target, ...round.score })
  const loot = roundLoot(session_id, round, ending)

  return { result, reached_target, bonuses, spends, loot }
}
