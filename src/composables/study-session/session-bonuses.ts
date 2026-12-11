import type { StudyBonus } from '@shared/rewards'
import { roundBonuses, roundClips, type RoundEnding } from '@shared/round'
import { activeId } from './session-progress'
import type { SessionRecord } from './session-record-types'

export function roundEndingOf(record: SessionRecord): RoundEnding {
  return { played_out: activeId(record) === null }
}

export function recordBonuses(record: SessionRecord): StudyBonus[] {
  const ending = roundEndingOf(record)

  return roundBonuses(record.round, ending)
}

export function recordClips(record: SessionRecord): number {
  const ending = roundEndingOf(record)

  return roundClips(record.round, ending)
}
