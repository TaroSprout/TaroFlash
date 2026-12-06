import { steadyHandItem } from '@shared/items'
import { definePowerUp, raiseFortune } from './define.ts'

export const STEADY_HAND_FORTUNE = 0.1

export const STEADY_HAND_DAYS = 21

const STEADY_HAND_RAISE = raiseFortune(STEADY_HAND_FORTUNE)

export const steadyHand = definePowerUp({
  item: steadyHandItem,
  play: 'slotted',
  fires: ({ answer }) => answer.passed && answer.before_interval >= STEADY_HAND_DAYS,
  changes: [STEADY_HAND_RAISE]
})
