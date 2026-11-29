import { indexDecks } from './deck-index'
import { decksOf, recordOf } from './session-progress'
import type { FaceSide } from './session-record'
import type { StudySession } from './study-session'

export function startingSideOf(session: StudySession, card: Card): FaceSide {
  const decks = decksOf(session)
  const setting = indexDecks(decks).startingSideFor(card.deck_id)

  if (setting !== 'random') return setting

  return recordOf(session)?.sides[card.id] ?? 'front'
}
