import { useWrites } from '../write-hook'
import type { DeckFields } from './writes'

export function useDeckWrites() {
  const write = useWrites()

  return {
    createDeck: (fields: DeckFields) => write('createDeck', fields),
    editDeck: (id: string, fields: DeckFields) => write('editDeck', { id, fields }),
    deleteDeck: (id: string) => write('deleteDeck', { id })
  }
}
