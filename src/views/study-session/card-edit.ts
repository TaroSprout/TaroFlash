import { categoryViewOf, editCardOf, type SessionPosition } from './session-position'
import { cardsOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record'
import type { PresentEffect, PresentState, Presented } from './session-presenter'
import type { StudySession } from './study-session'

export type EditFaceIntent = { kind: 'edit-face'; side: FaceSide; text: string }

export type SummaryEditor = {
  summary_editing_card: StudyCard | undefined
  summary_editor_side: FaceSide
}

const NO_EFFECTS: readonly PresentEffect[] = []

export function faceValues(side: FaceSide, text: string): Partial<Card> {
  return { [`${side}_text`]: text }
}

export function summaryEditorOf(session: StudySession, position: SessionPosition): SummaryEditor {
  const mode = categoryViewOf(position)?.mode

  if (mode?.kind !== 'editing') {
    return { summary_editing_card: undefined, summary_editor_side: 'front' }
  }

  const summary_editing_card = cardsOf(session).find((card) => card.id === mode.card_id)

  return { summary_editing_card, summary_editor_side: mode.side }
}

export function editFaceStep(state: PresentState, intent: EditFaceIntent): Presented {
  const card_id = editedCardOf(state)

  if (card_id === undefined) return { state, effects: NO_EFFECTS }

  const values = faceValues(intent.side, intent.text)
  const save: PresentEffect = { kind: 'command', command: { type: 'save-card', card_id, values } }

  return { state, effects: [save] }
}

function editedCardOf(state: PresentState): number | undefined {
  const overlay_card_id = editCardOf(state.position)

  if (overlay_card_id !== undefined) return overlay_card_id

  return summaryEditorOf(state.session, state.position).summary_editing_card?.id
}
