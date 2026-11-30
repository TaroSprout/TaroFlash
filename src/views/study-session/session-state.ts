import type { Grade } from 'ts-fsrs'
import { NO_ANNOUNCEMENTS, type AnnouncementQueue } from './award-announcement'
import type { Flip } from './card-flip'
import type { PreviewAt } from './rating-preview'
import { UNOPENED } from './session-boot'
import { IDLE, type Handoff } from './session-handoff'
import { START_POSITION, type SessionPosition } from './session-position'
import type { StudySession } from './session-types'

export type StudyUi = {
  position: SessionPosition
  handoff: Handoff
  announcements: AnnouncementQueue
  flip: Flip | null
  primed: Grade | null
  preview_at: PreviewAt | null
}

export type StudyState = { session: StudySession; ui: StudyUi }

export type StudyContext = { at: Date; rewarding: boolean }

export const INITIAL: StudyState = {
  session: UNOPENED,
  ui: {
    position: START_POSITION,
    handoff: IDLE,
    announcements: NO_ANNOUNCEMENTS,
    flip: null,
    primed: null,
    preview_at: null
  }
}
