import { hotHandItem } from '@shared/items'
import {
  definePowerUp,
  raiseFortune,
  SPENT_IF_FIRED,
  type AnswerFacts,
  type AnswerPlay,
  type HistoryEntry
} from './define.ts'

const FORGIVENESS = Math.log(0.6)
const MIN_THRESHOLD = 3
const MAX_THRESHOLD = 10
const FORTUNE_PER_THRESHOLD = 0.1
const DRIFT = 1e-9

export function hotHandThreshold(target_retention: number): number {
  const threshold = Math.round(FORGIVENESS / Math.log(target_retention))
  const atLeastMin = Math.max(MIN_THRESHOLD, threshold)

  return Math.min(MAX_THRESHOLD, atLeastMin)
}

function runPasses(history: readonly HistoryEntry[]): AnswerFacts[] {
  return history.reduce<AnswerFacts[]>((run, entry) => {
    if (entry.kind !== 'answer') return run

    return entry.answer.passed ? [...run, entry.answer] : []
  }, [])
}

function filledBefore({ history }: AnswerPlay): number {
  const filled = runPasses(history).reduce(
    (sum, pass) => sum + 1 / hotHandThreshold(pass.target_retention),
    0
  )

  return Math.floor(filled + DRIFT)
}

function hotHandBoost(play: AnswerPlay): number {
  return FORTUNE_PER_THRESHOLD * filledBefore(play)
}

const HOT_HAND_RAISE = raiseFortune(hotHandBoost)

export const hotHand = definePowerUp({
  item: hotHandItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: (play) => play.answer.passed && filledBefore(play) >= 1,
  changes: [HOT_HAND_RAISE]
})
