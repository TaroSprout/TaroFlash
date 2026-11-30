import type { Grade } from 'ts-fsrs'
import type { SessionCommand } from './session-engine'
import type { SessionFact } from './session-facts'
import type { StudySession } from './session-types'
import type { SfxRole } from '@/sfx/roles'
import type { PresentInput } from './session-presenter'

export type CommandEffect = { kind: 'command'; command: SessionCommand }

export type FlingEffect = { kind: 'fling'; grade: Grade }

export type SfxEffect = { kind: 'sfx'; id: SfxRole }

export type SliceInput = {
  event?: PresentInput
  before?: StudySession
  session: StudySession
  facts: readonly SessionFact[]
  at: Date
}

export type Step<S, E> = { state: S; effects: readonly E[] }

export const NO_EFFECTS: readonly never[] = []

export function commandOf(command: SessionCommand): CommandEffect {
  return { kind: 'command', command }
}
