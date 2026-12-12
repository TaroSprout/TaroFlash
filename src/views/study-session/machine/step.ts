import type { SessionFact, StudySession } from '@/composables/study-session'
import type { StudyEvent } from './study-events'

export type SliceInput = {
  session: StudySession
  event: StudyEvent
  facts: readonly SessionFact[]
  at: Date
}

export type Step<S, E> = { state: S; effects: readonly E[] }

export const NO_EFFECTS: readonly never[] = []
