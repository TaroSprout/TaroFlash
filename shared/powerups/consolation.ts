import { consolationItem } from '@shared/items'
import { addPoints, definePowerUp, SPENT_IF_FIRED } from './define.ts'

export const CONSOLATION_SHARE = 0.2

const CONSOLATION_POINTS = addPoints(CONSOLATION_SHARE)

export const consolation = definePowerUp({
  item: consolationItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: ({ answer }) => !answer.passed,
  changes: [CONSOLATION_POINTS]
})
