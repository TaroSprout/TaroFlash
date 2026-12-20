import { defineRowWrites, type InputOf } from '@/sync'
import { decks } from '../decks'
import { placement } from '../placement'
import { cards } from './table'

const CARD_EDITABLE = ['front_text', 'back_text', 'note'] as const

const card_placement = placement({ table: cards, rank: cards.rank, within: cards.deck_id })

const cardRows = defineRowWrites({
  table: cards,
  format: 1,
  names: { create: 'create_card', edit: 'edit_card', delete: 'delete_card' },
  editable: CARD_EDITABLE,
  parent: { table: decks, key: 'deck_id' },
  placed: card_placement
})

export const cardWrites = {
  createCard: cardRows.create,
  editCard: cardRows.edit,
  deleteCard: cardRows.delete
}

export type CardFields = InputOf<typeof cardWrites.editCard>['fields']

export type NewCard = InputOf<typeof cardWrites.createCard>
