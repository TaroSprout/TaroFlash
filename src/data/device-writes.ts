import type { WriteSet } from '@/sync'
import { cardWrites } from './cards'
import { deckWrites } from './decks'
import { reviewWrites } from './reviews'
import { studySessionWrites } from './study-sessions'

export const deviceWrites = {
  ...deckWrites,
  ...cardWrites,
  ...reviewWrites,
  ...studySessionWrites
} satisfies WriteSet

export type DeviceWrites = typeof deviceWrites
