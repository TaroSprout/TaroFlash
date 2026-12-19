import type { Write } from '@/sync'
import { cardWrites } from './cards'
import { deckWrites } from './decks'
import { reviewWrites } from './reviews'

export const deviceWrites: readonly Write<unknown>[] = [
  ...deckWrites.all,
  ...cardWrites.all,
  ...reviewWrites
]
