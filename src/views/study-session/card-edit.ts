import { categoryViewOf, editCardOf, type SessionPosition } from './session-position'
import { summaryEditorOf } from './category-view'
import type { FaceSide } from './session-record-types'
import { NO_EFFECTS } from './session-effects'
import type { SessionRequest, StudySession } from './session-types'

export type EditFaceIntent = { kind: 'edit-face'; side: FaceSide; text: string }

export function faceValues(side: FaceSide, text: string): Partial<Card> {
  return { [`${side}_text`]: text }
}

export function editFaceStep(
  session: StudySession,
  position: SessionPosition,
  intent: EditFaceIntent
): readonly SessionRequest[] {
  const card_id = editedCardOf(session, position)

  if (card_id === undefined) return NO_EFFECTS

  const values = faceValues(intent.side, intent.text)

  return [{ type: 'card-save-requested', card_id, values }]
}

function editedCardOf(session: StudySession, position: SessionPosition): number | undefined {
  const overlay_card_id = editCardOf(position)

  if (overlay_card_id !== undefined) return overlay_card_id

  const view = categoryViewOf(position)

  return summaryEditorOf(session, view).summary_editing_card?.id
}
