import { NO_EFFECTS } from './session-effects'
import type { RunnerEffect } from './session-runner'
import type { StudyUi } from './session-state'
import type { SessionEvent } from './session-types'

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
  const keys = Object.keys(patch) as (keyof StudyUi)[]
  const same = keys.every((key) => patch[key] === ui[key])

  return { ui: same ? ui : { ...ui, ...patch }, requests: NO_REQUESTS, effects }
}
