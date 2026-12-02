import { BASE_FORTUNE, CLIPS_PER_PASS } from '@/utils/study-rewards/score'
import type { SessionRecord } from './session-record-types'

export type SessionScore = { base: number; fortune: number }

export function baseClipsOf(record: SessionRecord): number {
  const scored = new Set<number>()
  let weights = 0

  for (const { card_id, passed, weight } of record.answers) {
    if (!passed || scored.has(card_id)) continue

    scored.add(card_id)
    weights += weight
  }

  return weights * CLIPS_PER_PASS
}

export function fortuneOf(_record: SessionRecord): number {
  return BASE_FORTUNE
}

export function scoreOf(record: SessionRecord): SessionScore {
  return { base: baseClipsOf(record), fortune: fortuneOf(record) }
}

export function bankedClips({ base, fortune }: SessionScore): number {
  return Math.floor(base * fortune)
}
