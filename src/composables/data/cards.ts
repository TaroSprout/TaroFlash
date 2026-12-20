import { cardWrites, deckCards } from '@/data/cards'
import { live } from './live-read'
import { memberWrites } from './write-hook'

export const useDeckCards = live(deckCards)

export const useCardWrites = memberWrites(cardWrites)
