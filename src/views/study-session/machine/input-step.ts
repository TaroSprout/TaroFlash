import { NO_EFFECTS } from './step'
import type { RunnerEffect } from './machine-types'
import type { StudyUi } from './session-state'
import type { SessionEvent } from '@/composables/study-session'

export type InputStep = {
  ui: StudyUi
  requests: readonly SessionEvent[]
  effects: readonly RunnerEffect[]
}

const NO_REQUESTS: readonly SessionEvent[] = []

export function requesting(ui: StudyUi, requests: readonly SessionEvent[]): InputStep {
  return { ui, requests, effects: NO_EFFECTS }
}

export function stepped(
  ui: StudyUi,
  patch: Partial<StudyUi>,
  effects: readonly RunnerEffect[] = NO_EFFECTS
): InputStep {
  return { ui: patched(ui, patch), requests: NO_REQUESTS, effects }
}

export function patched(ui: StudyUi, patch: Partial<StudyUi>): StudyUi {
  const keys = Object.keys(patch) as (keyof StudyUi)[]
  const same = keys.every((key) => patch[key] === ui[key])

  return same ? ui : { ...ui, ...patch }
}
