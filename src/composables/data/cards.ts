import { deckCards, type CardFields, type NewCard } from '@/data/cards'
import { live } from './live-read'
import { useWrites } from './write-hook'

export const useDeckCards = live(deckCards)

export function useCardWrites() {
  const write = useWrites()

  return {
    createCard: (card: NewCard) => write('createCard', card),
    editCard: (id: string, fields: CardFields) => write('editCard', { id, fields }),
    deleteCard: (id: string) => write('deleteCard', { id })
  }
}
