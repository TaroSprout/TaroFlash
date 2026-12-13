import type { PowerUpKey } from '@shared/powerups'
import type { StudyBonus } from '@shared/rewards'
import {
  finishRound,
  roundBonuses,
  roundClips,
  roundLoot,
  type RoundEnding,
  type RoundResult
} from '@shared/round'
import { activeId } from './session-progress'
import type { SessionRecord } from './session-record-types'

export function roundEndingOf(record: SessionRecord): RoundEnding {
  return record.round.ending ?? { played_out: activeId(record) === null }
}

export function recordBonuses(record: SessionRecord): StudyBonus[] {
  const ending = roundEndingOf(record)

  return roundBonuses(record.round, ending)
}

export function recordClips(record: SessionRecord): number {
  const ending = roundEndingOf(record)

  return roundClips(record.round, ending)
}

export function finishedRoundOf(record: SessionRecord): RoundResult {
  const ending = roundEndingOf(record)

  return finishRound(record.round, ending).result
}

export function recordLoot(record: SessionRecord): PowerUpKey[] {
  const ending = roundEndingOf(record)

  return roundLoot(record.session_id, record.round, ending)
}
