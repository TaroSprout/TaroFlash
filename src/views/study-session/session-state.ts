import type { Grade } from 'ts-fsrs'
import type { HandCharges, SlottedKey } from '@shared/powerups'
import type { Flip } from './card-flip'
import { PLAY_START, type PlayClock } from './card-play'
import { UNOPENED } from './session-boot'
import { IDLE, type Handoff } from './session-handoff'
import { PAYOUT_START, type PayoutBeat } from './payout-beat'
import { SCORE_START, type ScoreBeat } from './score-beat'
import { START_POSITION, type SessionPosition } from './session-position'
import type { StudySession } from './session-types'

export type StudyUi = {
  position: SessionPosition
  handoff: Handoff
  flip: Flip | null
  primed: Grade | null
  start_held: boolean
  payout: PayoutBeat
  score: ScoreBeat
  came_from: SessionPosition | null
  play: PlayClock
}

export type StudyState = { session: StudySession; ui: StudyUi }

export type StudyContext = {
  at: Date
  loadout: readonly SlottedKey[] | null
  charges: HandCharges
}

export const INITIAL: StudyState = {
  session: UNOPENED,
  ui: {
    position: START_POSITION,
    handoff: IDLE,
    flip: null,
    primed: null,
    start_held: false,
    payout: PAYOUT_START,
    score: SCORE_START,
    came_from: null,
    play: PLAY_START
  }
}
