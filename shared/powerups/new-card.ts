import { newCardItem } from '@shared/items'
import { definePowerUp, raiseFortune } from './define.ts'

export const NEW_CARD_FORTUNE = 0.1

const NEW_CARD_RAISE = raiseFortune(NEW_CARD_FORTUNE)

export const newCard = definePowerUp({
  item: newCardItem,
  play: 'slotted',
  fires: ({ answer }) => answer.passed && answer.is_new,
  changes: [NEW_CARD_RAISE]
})
