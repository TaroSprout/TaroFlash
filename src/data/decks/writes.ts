import { defineRowWrites, type InputOf } from '@/sync'
import { placement } from '../placement'
import { decks } from './table'

const DECK_EDITABLE = [
  'title',
  'description',
  'tags',
  'study_config',
  'cover_config',
  'card_attributes'
] as const

const deck_placement = placement({ table: decks, rank: decks.rank })

const deckRows = defineRowWrites({
  table: decks,
  format: 1,
  names: { create: 'create_deck', edit: 'edit_deck', delete: 'delete_deck' },
  editable: DECK_EDITABLE,
  placed: deck_placement
})

export const deckWrites = {
  createDeck: deckRows.create,
  editDeck: deckRows.edit,
  deleteDeck: deckRows.delete
}

export type DeckFields = InputOf<typeof deckWrites.editDeck>['fields']
