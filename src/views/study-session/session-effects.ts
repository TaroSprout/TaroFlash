import type { Grade } from 'ts-fsrs'
import type { SessionFact } from './session-facts'
import type { PayoutFiring } from '@shared/powerups'
import type { StudySession } from './session-types'
import type { SfxRole } from '@/sfx/roles'

export type FlingEffect = { kind: 'fling'; grade: Grade }

export type SfxEffect = { kind: 'sfx'; id: SfxRole }

export type ScoreShown = { points: number; fortune: number }

export type SweepPlay = {
  beat: 'sweep'
  card_id: number
  points: number
  firings: readonly PayoutFiring[]
}

export type BankPlay = {
  beat: 'bank'
  from: ScoreShown
  to: ScoreShown
  firings: readonly PayoutFiring[]
}

export type ScorePlay = SweepPlay | BankPlay

export type ScoreEffect = { kind: 'play-score'; play: ScorePlay }

export type SliceInput = {
  session: StudySession
  facts: readonly SessionFact[]
  at: Date
}

export type Step<S, E> = { state: S; effects: readonly E[] }

export const NO_EFFECTS: readonly never[] = []
