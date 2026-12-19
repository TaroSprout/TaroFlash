import { deckById, deckList, type DeckFields } from '@/data/decks'
import { live } from './live-read'
import { useWrites } from './write-hook'

export const useDecks = live(deckList)
export const useDeck = live(deckById)

export function useDeckWrites() {
  const write = useWrites()

  return {
    createDeck: (fields: DeckFields) => write('createDeck', fields),
    editDeck: (id: string, fields: DeckFields) => write('editDeck', { id, fields }),
    deleteDeck: (id: string) => write('deleteDeck', { id })
  }
}
