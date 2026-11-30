import { categoryViewOf, editCardOf, type SessionPosition } from './session-position'
import { cardsOf, type StudyCard } from './session-progress'
import type { FaceSide } from './session-record-types'
import { NO_EFFECTS, type CommandEffect } from './presenter-effects'
import type { StudySession } from './session-types'

export type EditFaceIntent = { kind: 'edit-face'; side: FaceSide; text: string }

export type SummaryEditor = {
  summary_editing_card: StudyCard | undefined
  summary_editor_side: FaceSide
}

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

export function editFaceStep(
  session: StudySession,
  position: SessionPosition,
  intent: EditFaceIntent
): readonly CommandEffect[] {
  const card_id = editedCardOf(session, position)

  if (card_id === undefined) return NO_EFFECTS

  const values = faceValues(intent.side, intent.text)

  return [{ kind: 'command', command: { type: 'save-card', card_id, values } }]
}

function editedCardOf(session: StudySession, position: SessionPosition): number | undefined {
  const overlay_card_id = editCardOf(position)

  if (overlay_card_id !== undefined) return overlay_card_id

  return summaryEditorOf(session, position).summary_editing_card?.id
}
