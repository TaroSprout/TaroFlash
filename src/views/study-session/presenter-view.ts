import type { Grade, RecordLog } from 'ts-fsrs'
import { currentAnnouncement, type AwardAnnouncement } from './award-announcement'
import { displaySideOf } from './card-flip'
import { indexDecks } from './deck-index'
import { previewGrades } from './session-grading'
import { categoryModeOf, openCategoryOf, summaryEditCardOf } from './session-chrome'
import { editCardOf, isBareStudying, type SessionPosition } from './session-position'
import {
  activeCardOf,
  cardsOf,
  decksOf,
  nextId,
  recordOf,
  type StudyCard
} from './session-progress'
import type { Handoff } from './session-handoff'
import type { PresentState } from './session-presenter'
import type { SummaryCategory } from './session-summary/aggregate'

export type PresenterView = {
  position: SessionPosition
  can_edit: boolean
  editing: boolean
  is_selecting: boolean
  open_category: SummaryCategory | null
  summary_editing_card_id: number | null
  handing_off: boolean
  preview_card: StudyCard | undefined
  preview_side: CardSide
  announcement: AwardAnnouncement | null
  display_side: CardSide
  primed: Grade | null
  rating_preview: RecordLog | undefined
}

export function viewOf(state: PresentState): PresenterView {
  const { position, handoff } = state
  const handing_off = isHandingOff(handoff)

  return {
    position,
    can_edit: isBareStudying(position) && handoff.phase === 'idle',
    editing: editCardOf(position) !== undefined,
    is_selecting: categoryModeOf(position) === 'selecting',
    open_category: openCategoryOf(position),
    summary_editing_card_id: summaryEditCardOf(position),
    handing_off,
    preview_card: handing_off ? activeCardOf(state.session) : nextCardOf(state),
    preview_side: handoff.phase === 'flipping-in' ? handoff.side : 'cover',
    announcement: currentAnnouncement(state.announcements),
    display_side: displaySideOf(state),
    primed: state.primed,
    rating_preview: ratingPreviewOf(state)
  }
}

function ratingPreviewOf(state: PresentState): RecordLog | undefined {
  const active = activeCardOf(state.session)
  const { preview_at } = state

  if (!active || preview_at?.card_id !== active.id) return undefined

  const decks = decksOf(state.session)
  const scheduler = indexDecks(decks).schedulerFor(active.deck_id)

  return previewGrades(active, scheduler, preview_at.at)
}

function isHandingOff(handoff: Handoff): boolean {
  return handoff.phase !== 'idle' && handoff.phase !== 'flinging'
}

function nextCardOf(state: PresentState): StudyCard | undefined {
  const record = recordOf(state.session)
  const next_id = record ? nextId(record) : null

  if (next_id === null) return undefined

  return cardsOf(state.session).find((card) => card.id === next_id)
}
