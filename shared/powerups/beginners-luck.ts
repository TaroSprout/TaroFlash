import { isLearning } from '@shared/card-traits'
import { beginnersLuckItem } from '@shared/items'
import { definePowerUp, raiseFortune, SPENT_IF_FIRED } from './define.ts'

export const BEGINNERS_LUCK_FORTUNE = 0.1

const BEGINNERS_LUCK_RAISE = raiseFortune(BEGINNERS_LUCK_FORTUNE)

export const beginnersLuck = definePowerUp({
  item: beginnersLuckItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: ({ answer }) => answer.passed && isLearning(answer),
  changes: [BEGINNERS_LUCK_RAISE]
})
