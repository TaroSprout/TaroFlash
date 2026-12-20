import { deckById, deckList, deckWrites } from '@/data/decks'
import { live } from './live-read'
import { memberWrites } from './write-hook'

export const useDecks = live(deckList)
export const useDeck = live(deckById)

export const useDeckWrites = memberWrites(deckWrites)
