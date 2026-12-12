import type { RoundResult } from '@shared/round'
import type { RunClimb } from '@type/study-session'
import {
  finishedRoundOf,
  lifecycleOf,
  recordOf,
  type StudySession
} from '@/composables/study-session'
import { screenNameOf } from './session-screen'
import type { SessionPosition } from './session-position'
import type { ReturnInput } from './machine-types'
import { NO_EFFECTS, type SliceInput, type Step } from './step'
import type { PathEffect, PathPlay } from './screen-effects'

export type ReturnBeat =
  | 'arriving'
  | 'stamping'
  | 'stamped'
  | 'gliding'
  | 'revealing'
  | 'shaking'
  | 'shaken'

export type FinishedRound = RoundResult & { stage: number }

export type Returning = {
  climb: RunClimb
  finished: FinishedRound
  beat: ReturnBeat
}

export type RoundReturn = Returning | null

export type ReturnStep = Step<RoundReturn, PathEffect>

type BeatStep = { from: ReturnBeat; to: ReturnBeat | null }

const BEAT_STEPS: Record<Exclude<ReturnInput['type'], 'round-path-entered'>, BeatStep> = {
  'round-stamped': { from: 'stamping', to: 'stamped' },
  'round-shaken': { from: 'shaking', to: 'shaken' },
  'round-glided': { from: 'gliding', to: 'revealing' },
  'round-revealed': { from: 'revealing', to: null }
}

const PATH_PLAYS: Partial<Record<ReturnBeat, PathPlay>> = {
  gliding: 'glide',
  shaking: 'shake'
}

const RETURN_INPUTS: readonly string[] = [
  'round-path-entered',
  'round-stamped',
  'round-shaken',
  'round-glided',
  'round-revealed'
] satisfies readonly ReturnInput['type'][]

export function isReturnInput<T extends { type: string }>(
  event: T
): event is Extract<T, ReturnInput> {
  return RETURN_INPUTS.includes(event.type)
}

export function returnOf(session: StudySession): RoundReturn {
  const record = recordOf(session)

  if (!record || session.status !== 'live' || record.phase !== 'summary') return null

  const result = finishedRoundOf(record)
  const finished = { ...result, stage: session.climb.stage }

  return { climb: session.climb, finished, beat: 'arriving' }
}

export function returnOn(
  prev: RoundReturn,
  { session }: Pick<SliceInput, 'session'>,
  position: SessionPosition
): ReturnStep {
  if (prev === null) return still(prev)
  if (session.status === 'released' || screenNameOf(position) !== 'round') return still(null)

  const next = landed(prev, session)

  return played(prev, next)
}

export function returnAfter(
  prev: RoundReturn,
  input: ReturnInput,
  session: StudySession
): ReturnStep {
  if (prev === null) return still(prev)

  const beat = beatAfter(prev, input.type)

  if (beat === null) return still(null)
  if (beat === prev.beat) return still(prev)

  const next = landed({ ...prev, beat }, session)

  return played(prev, next)
}

function beatAfter(returning: Returning, input: ReturnInput['type']): ReturnBeat | null {
  if (input === 'round-path-entered') return enteredBeat(returning)

  const { from, to } = BEAT_STEPS[input]

  return returning.beat === from ? to : returning.beat
}

function enteredBeat({ beat, finished }: Returning): ReturnBeat {
  if (beat !== 'arriving') return beat

  return finished.cleared ? 'stamping' : 'shaking'
}

function landed(next: Returning, session: StudySession): RoundReturn {
  if (lifecycleOf(session) !== 'cover') return next
  if (next.beat === 'shaken') return null
  if (next.beat !== 'stamped') return next

  return climbedPast(next, session) ? { ...next, beat: 'gliding' } : null
}

function climbedPast({ climb }: Returning, session: StudySession): boolean {
  if (session.status !== 'live') return false

  return session.climb.rounds.length === climb.rounds.length + 1
}

function played(prev: Returning, next: RoundReturn): ReturnStep {
  const beat = next?.beat

  if (!beat || beat === prev.beat) return still(next)

  const play = PATH_PLAYS[beat]
  const effects: PathEffect[] = play ? [{ kind: 'play-round-path', play }] : []

  return { state: next, effects }
}

function still(state: RoundReturn): ReturnStep {
  return { state, effects: NO_EFFECTS }
}
