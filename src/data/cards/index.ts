import { live } from '../live-read'
import { deckCards } from './reads'

export { cards } from './table'
export { cardWrites } from './writes'
export type { CardFields, NewCard } from './writes'
export { useCardWrites } from './write-hook'

export const useDeckCards = live(deckCards)
