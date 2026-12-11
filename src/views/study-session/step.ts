import type { SessionFact } from './session-facts'
import type { StudySession } from './session-types'

export type SliceInput = {
  session: StudySession
  facts: readonly SessionFact[]
  at: Date
}

export type Step<S, E> = { state: S; effects: readonly E[] }

export const NO_EFFECTS: readonly never[] = []
