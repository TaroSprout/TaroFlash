import { beginnersLuckItem } from '@shared/items'
import { definePowerUp, raiseFortune } from './define.ts'

export const BEGINNERS_LUCK_FORTUNE = 0.1

const BEGINNERS_LUCK_RAISE = raiseFortune(BEGINNERS_LUCK_FORTUNE)

export const beginnersLuck = definePowerUp({
  item: beginnersLuckItem,
  play: 'slotted',
  fires: ({ answer }) => answer.passed && answer.is_new,
  changes: [BEGINNERS_LUCK_RAISE]
})
