import type { Grade } from 'ts-fsrs'
import type { SwipeSignals } from '@type/study-session'
import type { PlayAct } from '@shared/powerups'
import type { FaceSide } from '@/composables/study-session'
import type { PayoutInput, ReturnInput, ScoreInput, SessionSettlement } from './machine-types'

export type GradeIntent = { kind: 'grade'; grade: Grade; swipe?: SwipeSignals }

export type PowerUpIntent = { kind: 'power-up'; act: Exclude<PlayAct, { kind: 'rolled' }> }

export type NavIntent =
  | { kind: 'deal' }
  | { kind: 'edit' }
  | { kind: 'stop-edit' }
  | { kind: 'back' }
  | { kind: 'dismiss' }
  | { kind: 'leave' }
  | { kind: 'toggle-pouch' }

export type EditFaceIntent = { kind: 'edit-face'; side: FaceSide; text: string }

export type PromptIntent = { kind: 'delete-cards' } | { kind: 'move-cards' }

export type SessionIntent =
  | { kind: 'start' }
  | { kind: 'flip' }
  | GradeIntent
  | NavIntent
  | EditFaceIntent
  | PromptIntent
  | PowerUpIntent
  | { kind: 'cash-out' }

export type AnimationDone =
  | { type: 'fling-landed' }
  | { type: 'deal-in-done' }
  | { type: 'flip-in-done' }
  | { type: 'card-returned' }

export type VisibilityInput = { type: 'app-hidden' } | { type: 'app-shown' }

export type CompletionInput =
  | AnimationDone
  | VisibilityInput
  | PayoutInput
  | ReturnInput
  | ScoreInput

export type StudyInput =
  | { type: 'intent'; intent: SessionIntent }
  | { type: 'grade-primed'; grade: Grade | null }
  | CompletionInput

export type StudyEvent = StudyInput | SessionSettlement
