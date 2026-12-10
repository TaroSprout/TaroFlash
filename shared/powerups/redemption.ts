import { redemptionItem } from '@shared/items'
import { definePowerUp, raiseFortune, SPENT_IF_FIRED } from './define.ts'

export const REDEMPTION_FORTUNE = 0.1

const REDEMPTION_RAISE = raiseFortune(REDEMPTION_FORTUNE)

export const redemption = definePowerUp({
  item: redemptionItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: ({ answer }) => answer.passed && (answer.overdue || answer.lapsed),
  changes: [REDEMPTION_RAISE]
})
