import { isHard } from '@shared/card-traits'
import { longShotItem } from '@shared/items'
import { FOIL_POINTS_FACTOR } from '@shared/rewards'
import { addPoints, definePowerUp, SPENT_IF_FIRED } from './define.ts'

export const LONG_SHOT_SHARE = FOIL_POINTS_FACTOR - 1

const LONG_SHOT_POINTS = addPoints(LONG_SHOT_SHARE)

export const longShot = definePowerUp({
  item: longShotItem,
  play: 'slotted',
  cost: SPENT_IF_FIRED,
  fires: ({ answer }) => answer.passed && isHard(answer),
  changes: [LONG_SHOT_POINTS]
})
