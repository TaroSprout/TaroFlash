import { cardMods, cards, decks, reviewLogs, reviews, runs, studySessions } from './tables'

export const deviceTables = [
  decks,
  cards,
  reviews,
  reviewLogs,
  cardMods,
  studySessions,
  runs
] as const
