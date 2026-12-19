import { live } from '../live-read'
import { deckCards } from './reads'

export { cards } from './table'
export { cardWrites, newCardChange } from './writes'
export type { CardFields, NewCard } from './writes'

export const useDeckCards = live(deckCards)
