import { defineRowWrites, type InputOf } from '@/sync'
import { decks } from '../decks'
import { defineMove } from '../move'
import { placement } from '../placement'
import { cards } from './table'

const CARD_EDITABLE = ['front_text', 'back_text', 'note'] as const

const card_placement = placement({ table: cards, rank: cards.rank, within: cards.deck_id })

const card_parent = { table: decks, key: 'deck_id' } as const

const cardRows = defineRowWrites({
  table: cards,
  format: 1,
  names: { create: 'create_card', edit: 'edit_card', delete: 'delete_card' },
  editable: CARD_EDITABLE,
  parent: card_parent,
  placed: card_placement
})

const moveCard = defineMove({
  name: 'move_card',
  format: 1,
  table: cards,
  placed: card_placement,
  parent: card_parent
})

export const cardWrites = {
  createCard: cardRows.create,
  editCard: cardRows.edit,
  deleteCard: cardRows.delete,
  moveCard
}

export type CardFields = InputOf<typeof cardWrites.editCard>['fields']

export type NewCard = InputOf<typeof cardWrites.createCard>
