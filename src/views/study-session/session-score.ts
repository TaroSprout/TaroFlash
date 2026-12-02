import { BASE_FORTUNE, CLIPS_PER_PASS } from '@/utils/study-rewards/score'
import type { Answer, SessionScore } from './session-record-types'

export const EMPTY_SCORE: SessionScore = { base: 0, fortune: BASE_FORTUNE, scored: [] }

export function scoreOn(score: SessionScore, { card_id, passed, weight }: Answer): SessionScore {
  if (!passed || score.scored.includes(card_id)) return score

  return {
    base: score.base + weight * CLIPS_PER_PASS,
    fortune: score.fortune,
    scored: [...score.scored, card_id]
  }
}

export function bankedClips({ base, fortune }: SessionScore): number {
  return Math.floor(base * fortune)
}
