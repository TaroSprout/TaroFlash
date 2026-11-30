import { categorySelectionOf } from './session-category'
import { categoryViewOf, type SessionPosition } from './session-position'
import { activeCardOf, cardsOf, type StudyCard } from './session-progress'
import { NO_EFFECTS, commandOf, type CommandEffect } from './presenter-effects'
import type { StudySession } from './session-types'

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

export function promptStep(
  session: StudySession,
  position: SessionPosition,
  intent: PromptIntent
): readonly PromptEffect[] {
  const cards = targetCardsOf(session, position, intent.target)

  if (cards.length === 0) return NO_EFFECTS

  return [intent.kind === 'delete-cards' ? confirmDeleteOf(cards) : moveTargetOf(cards)]
}

export function answerStep(session: StudySession, answer: PromptAnswer): readonly CommandEffect[] {
  if (answer.type === 'delete-confirmed') return deleteConfirmedStep(answer.card_ids)

  return cardsMovedStep(session, answer.card_ids, answer.deck_id)
}

export function isPromptAnswer(event: { type: string }): event is PromptAnswer {
  return event.type === 'delete-confirmed' || event.type === 'cards-moved'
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

function deleteConfirmedStep(card_ids: number[]): readonly CommandEffect[] {
  return [commandOf({ type: 'delete-cards', card_ids })]
}

function cardsMovedStep(
  session: StudySession,
  card_ids: number[],
  deck_id: number
): readonly CommandEffect[] {
  const departed = departedCardsOf(session, card_ids, deck_id)

  return departed.map((card) => commandOf({ type: 'card-removed', card_id: card.id }))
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

function departedCardsOf(session: StudySession, card_ids: number[], deck_id: number): StudyCard[] {
  const moved = new Set(card_ids)

  return cardsOf(session).filter((card) => moved.has(card.id) && card.deck_id !== deck_id)
}

function targetCardsOf(
  session: StudySession,
  position: SessionPosition,
  target: CardTarget
): StudyCard[] {
  if (target.kind === 'active') return activeCardsOf(session)

  const view = categoryViewOf(position)
  const { category_cards, selected_ids } = categorySelectionOf(session, view)

  if (target.kind === 'card') return category_cards.filter((card) => card.id === target.card_id)

  return category_cards.filter((card) => selected_ids.includes(card.id))
}

function activeCardsOf(session: StudySession): StudyCard[] {
  const card = activeCardOf(session)

  return card ? [card] : []
}
