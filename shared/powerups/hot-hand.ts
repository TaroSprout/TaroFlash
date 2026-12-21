import { hotHandItem } from '@shared/items'
import { definePowerUp, raiseFortune, SPENT_IF_FIRED, type AnswerPlay } from './define.ts'

export const HOT_HAND_FORTUNE = 0.1

const PASSES_PER_RAISE = 3

const HOT_HAND_RAISE = raiseFortune(HOT_HAND_FORTUNE)

function runWithPass({ history }: AnswerPlay): number {
  const run_before = history.reduce((run, { passed }) => (passed ? run + 1 : 0), 0)

  return run_before + 1
}

export const hotHand = definePowerUp({
  item: hotHandItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: (play) => play.answer.passed && runWithPass(play) % PASSES_PER_RAISE === 0,
  changes: [HOT_HAND_RAISE]
})
