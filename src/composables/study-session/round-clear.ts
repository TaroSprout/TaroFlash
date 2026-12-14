import { standingOf } from './round-read'
import type { RoundEnding, RoundState } from './round-types'

export function isCleanSweep({ answers }: RoundState, { played_out }: RoundEnding): boolean {
  return played_out && answers.length > 0 && answers.every((answered) => answered.passed)
}

export function isRoundCleared(round: RoundState, ending: RoundEnding): boolean {
  const { target, reached } = standingOf(round)

  return target <= 0 || reached || isCleanSweep(round, ending)
}
