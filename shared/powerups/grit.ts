import { gritItem } from '@shared/items'
import {
  definePowerUp,
  raiseFortune,
  SPENT_IF_FIRED,
  type AnswerPlay,
  type HistoryEntry
} from './define.ts'

export const GRIT_FORTUNE_PER_STACK = 0.1

export const GRIT_MAX_STACKS = 5

function stacksOf(count: number, entry: HistoryEntry): number {
  if (entry.kind !== 'answer') return count
  if (entry.answer.passed) return 0

  return entry.answer.hard ? count + 1 : count
}

export function gritStacks({ history }: AnswerPlay): number {
  const stacks = history.reduce(stacksOf, 0)

  return Math.min(GRIT_MAX_STACKS, stacks)
}

function gritBoost(play: AnswerPlay): number {
  return GRIT_FORTUNE_PER_STACK * gritStacks(play)
}

const GRIT_RAISE = raiseFortune(gritBoost)

export const grit = definePowerUp({
  item: gritItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: (play) => play.answer.passed && gritStacks(play) >= 1,
  changes: [GRIT_RAISE]
})
