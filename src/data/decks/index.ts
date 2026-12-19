import { live } from '../live-read'
import { deckById, deckList } from './reads'

export { decks } from './table'
export { deckWrites } from './writes'
export type { DeckFields } from './writes'

export const useDecks = live(deckList)
export const useDeck = live(deckById)
