import { editCardOf, type SessionPosition } from './session-position'
import type { FaceSide } from './session-record-types'
import { NO_EFFECTS } from './session-effects'
import type { SessionRequest } from './session-types'

export type EditFaceIntent = { kind: 'edit-face'; side: FaceSide; text: string }

export function faceValues(side: FaceSide, text: string): Partial<Card> {
  return { [`${side}_text`]: text }
}

export function editFaceStep(
  position: SessionPosition,
  intent: EditFaceIntent
): readonly SessionRequest[] {
  const card_id = editCardOf(position)

  if (card_id === undefined) return NO_EFFECTS

  const values = faceValues(intent.side, intent.text)

  return [{ type: 'card-save-requested', card_id, values }]
}
