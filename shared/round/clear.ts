import { roundResult } from './target.ts'
import type { RoundEnding, RoundState } from './types.ts'

export function isCleanSweep({ answers }: RoundState, { played_out }: RoundEnding): boolean {
  return played_out && answers.length > 0 && answers.every((answered) => answered.passed)
}

export function isRoundCleared(round: RoundState, ending: RoundEnding): boolean {
  const { cleared } = roundResult({ target: round.target, ...round.score })

  return cleared || isCleanSweep(round, ending)
}
