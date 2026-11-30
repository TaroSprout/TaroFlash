import { categorySelectionOf } from './session-category'
import { categoryViewOf } from './session-position'
import { activeCardOf, type StudyCard } from './session-progress'
import type { PresentEffect, PresentState, Presented } from './session-presenter'

export type CardTarget =
  | { kind: 'active' }
  | { kind: 'selected' }
  | { kind: 'card'; card_id: number }

export type PromptIntent = { kind: 'delete-cards'; target: CardTarget }

export type PromptEffect = { kind: 'confirm-delete'; card_ids: number[] }

export type PromptAnswer = { type: 'delete-confirmed'; card_ids: number[] }

export type SessionPrompts = {
  confirmDelete: (count: number) => Promise<boolean>
}

const NO_EFFECTS: readonly PresentEffect[] = []

export function promptStep(state: PresentState, intent: PromptIntent): Presented {
  const cards = targetCardsOf(state, intent.target)

  if (cards.length === 0) return { state, effects: NO_EFFECTS }

  const card_ids = cards.map((card) => card.id)

  return { state, effects: [{ kind: 'confirm-delete', card_ids }] }
}

export function answerStep(state: PresentState, answer: PromptAnswer): Presented {
  const effect: PresentEffect = {
    kind: 'command',
    command: { type: 'delete-cards', card_ids: answer.card_ids }
  }

  return { state, effects: [effect] }
}

function targetCardsOf(state: PresentState, target: CardTarget): StudyCard[] {
  if (target.kind === 'active') return activeCardsOf(state)

  const view = categoryViewOf(state.position)
  const { category_cards, selected_ids } = categorySelectionOf(state.session, view)

  if (target.kind === 'card') return category_cards.filter((card) => card.id === target.card_id)

  return category_cards.filter((card) => selected_ids.includes(card.id))
}

function activeCardsOf(state: PresentState): StudyCard[] {
  const card = activeCardOf(state.session)

  return card ? [card] : []
}
