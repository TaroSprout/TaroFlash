import { sessionScore } from '@shared/rewards'
import type { Answer, SessionScore } from './session-record-types'

export const EMPTY_SCORE: SessionScore = { base: 0, fortune: sessionScore.base_fortune, scored: [] }

export function scoreOn(score: SessionScore, { card_id, passed, weight }: Answer): SessionScore {
  if (!passed || score.scored.includes(card_id)) return score

  return {
    base: score.base + weight * sessionScore.clips_per_pass,
    fortune: score.fortune,
    scored: [...score.scored, card_id]
  }
}
