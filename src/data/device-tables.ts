import { cardMods } from './card-mods'
import { cards } from './cards'
import { decks } from './decks'
import { reviewLogs } from './review-logs'
import { reviews } from './reviews'
import { runs } from './runs'
import { studySessions } from './study-sessions'

export const deviceTables = [
  decks,
  cards,
  reviews,
  reviewLogs,
  cardMods,
  studySessions,
  runs
] as const
