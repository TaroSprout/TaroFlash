import { categoryModeOf, openCategoryOf, summaryEditCardOf } from './session-chrome'
import { editCardOf, isBareStudying, type SessionPosition } from './session-position'
import type { PresentState } from './session-presenter'
import type { SummaryCategory } from './session-summary/aggregate'

export type PresenterView = {
  position: SessionPosition
  can_edit: boolean
  editing: boolean
  is_selecting: boolean
  open_category: SummaryCategory | null
  summary_editing_card_id: number | null
}

export function viewOf(state: PresentState): PresenterView {
  const { position } = state

  return {
    position,
    can_edit: isBareStudying(position),
    editing: editCardOf(position) !== undefined,
    is_selecting: categoryModeOf(position) === 'selecting',
    open_category: openCategoryOf(position),
    summary_editing_card_id: summaryEditCardOf(position)
  }
}
