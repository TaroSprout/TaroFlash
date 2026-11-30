import { categorySelectionOf } from './session-category'
import { categoryViewOf } from './session-position'
import { activeCardOf, cardsOf, type StudyCard } from './session-progress'
import type { PresentEffect, PresentState, Presented } from './session-presenter'

export type CardTarget =
  | { kind: 'active' }
  | { kind: 'selected' }
  | { kind: 'card'; card_id: number }

export type PromptIntent =
  | { kind: 'delete-cards'; target: CardTarget }
  | { kind: 'move-cards'; target: CardTarget }

export type MoveTargetPrompt = {
  kind: 'pick-move-target'
  cards: StudyCard[]
  source_deck_ids: number[]
  current_deck_id: number | undefined
}

export type PromptEffect = { kind: 'confirm-delete'; card_ids: number[] } | MoveTargetPrompt

export type PromptAnswer =
  | { type: 'delete-confirmed'; card_ids: number[] }
  | { type: 'cards-moved'; card_ids: number[]; deck_id: number }

export type SessionPrompts = {
  confirmDelete: (count: number) => Promise<boolean>
  pickMoveTarget: (prompt: MoveTargetPrompt) => Promise<{ deck_id: number } | undefined>
}

const NO_EFFECTS: readonly PresentEffect[] = []

export function promptStep(state: PresentState, intent: PromptIntent): Presented {
  const cards = targetCardsOf(state, intent.target)

  if (cards.length === 0) return { state, effects: NO_EFFECTS }

  const prompt = intent.kind === 'delete-cards' ? confirmDeleteOf(cards) : moveTargetOf(cards)

  return { state, effects: [prompt] }
}

export function answerStep(state: PresentState, answer: PromptAnswer): Presented {
  if (answer.type === 'delete-confirmed') return deleteConfirmedStep(state, answer.card_ids)

  return cardsMovedStep(state, answer.card_ids, answer.deck_id)
}

export function answerOf(prompts: SessionPrompts, prompt: PromptEffect) {
  if (prompt.kind === 'confirm-delete') return deleteAnswerOf(prompts, prompt.card_ids)

  return moveAnswerOf(prompts, prompt)
}

async function deleteAnswerOf(
  prompts: SessionPrompts,
  card_ids: number[]
): Promise<PromptAnswer | null> {
  const confirmed = await prompts.confirmDelete(card_ids.length)

  return confirmed ? { type: 'delete-confirmed', card_ids } : null
}

async function moveAnswerOf(
  prompts: SessionPrompts,
  prompt: MoveTargetPrompt
): Promise<PromptAnswer | null> {
  const picked = await prompts.pickMoveTarget(prompt)

  if (!picked) return null

  const card_ids = prompt.cards.map((card) => card.id)

  return { type: 'cards-moved', card_ids, deck_id: picked.deck_id }
}

function deleteConfirmedStep(state: PresentState, card_ids: number[]): Presented {
  const effect: PresentEffect = { kind: 'command', command: { type: 'delete-cards', card_ids } }

  return { state, effects: [effect] }
}

function cardsMovedStep(state: PresentState, card_ids: number[], deck_id: number): Presented {
  const departed = departedCardsOf(state, card_ids, deck_id)
  const effects = departed.map(
    (card): PresentEffect => ({
      kind: 'command',
      command: { type: 'card-removed', card_id: card.id }
    })
  )

  return { state, effects }
}

function confirmDeleteOf(cards: StudyCard[]): PromptEffect {
  const card_ids = cards.map((card) => card.id)

  return { kind: 'confirm-delete', card_ids }
}

function moveTargetOf(cards: StudyCard[]): MoveTargetPrompt {
  const deck_ids = cards.map((card) => card.deck_id)
  const known = deck_ids.filter((id): id is number => id !== undefined)
  const source_deck_ids = [...new Set(known)]
  const current_deck_id = source_deck_ids.length === 1 ? source_deck_ids[0] : undefined

  return { kind: 'pick-move-target', cards, source_deck_ids, current_deck_id }
}

function departedCardsOf(state: PresentState, card_ids: number[], deck_id: number): StudyCard[] {
  const moved = new Set(card_ids)

  return cardsOf(state.session).filter((card) => moved.has(card.id) && card.deck_id !== deck_id)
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
