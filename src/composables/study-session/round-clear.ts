import { roundResult } from './round-target'
import type { RoundEnding, RoundState } from './round-types'

export function isCleanSweep({ answers }: RoundState, { played_out }: RoundEnding): boolean {
  return played_out && answers.length > 0 && answers.every((answered) => answered.passed)
}

export function isRoundCleared(round: RoundState, ending: RoundEnding): boolean {
  const { cleared } = roundResult({ target: round.target, ...round.score })

  return cleared || isCleanSweep(round, ending)
}
