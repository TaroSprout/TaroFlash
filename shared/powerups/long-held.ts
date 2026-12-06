import { longHeldItem } from '@shared/items'
import { definePowerUp, raiseFortune } from './define.ts'

export const LONG_HELD_FORTUNE = 0.1

export const LONG_HELD_DAYS = 21

const LONG_HELD_RAISE = raiseFortune(LONG_HELD_FORTUNE)

export const longHeld = definePowerUp({
  item: longHeldItem,
  play: 'slotted',
  fires: ({ answer }) => answer.passed && answer.before_interval >= LONG_HELD_DAYS,
  changes: [LONG_HELD_RAISE]
})
