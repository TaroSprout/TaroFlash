import { useWrites } from '../write-hook'
import type { CardFields, NewCard } from './writes'

export function useCardWrites() {
  const write = useWrites()

  return {
    createCard: (card: NewCard) => write('createCard', card),
    editCard: (id: string, fields: CardFields) => write('editCard', { id, fields }),
    deleteCard: (id: string) => write('deleteCard', { id })
  }
}
