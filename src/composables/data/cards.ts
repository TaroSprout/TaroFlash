import { cardWrites, deckCards } from '@/data/cards'
import { live } from './live-read'
import { memberBatches, memberWrites } from './write-hook'

export const useDeckCards = live(deckCards)

export const useCardWrites = memberWrites(cardWrites)

export const useCardBatches = memberBatches(cardWrites)
