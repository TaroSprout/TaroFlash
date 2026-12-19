import type { WriteSet } from '@/sync'
import { cardWrites } from './cards'
import { deckWrites } from './decks'
import { reviewWrites } from './reviews'

export const deviceWrites = {
  ...deckWrites,
  ...cardWrites,
  ...reviewWrites
} satisfies WriteSet

export type DeviceWrites = typeof deviceWrites
