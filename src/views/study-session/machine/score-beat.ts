import type { PayoutFiring } from '@shared/powerups'
import { scoreLadder } from '@shared/rewards'
import { roundResult, roundScore, targetOf } from '@shared/round'
import type { ScoreEffect, ScoreShown } from './screen-effects'
import { NO_EFFECTS, type SliceInput, type Step } from './step'
import {
  type SessionFact,
  arrivalPreviewOf,
  activeId,
  recordOf,
  type SessionRecord,
  type StudySession
} from '@/composables/study-session'
import { IDLE, type Handoff } from './session-handoff'
import type { ScoreInput } from './machine-types'

export type ScoreArrival = { card_id: number; beat: 'arriving' | 'sweep' | 'swept' }

export type ScoreBeat = {
  bank: 'counting' | 'firing' | 'still'
  shown: ScoreShown
  arrival: ScoreArrival | null
}

export type ScoreStep = Step<ScoreBeat, ScoreEffect>

type ScoreSlice = Pick<SliceInput, 'session' | 'facts'>

type Arrivals = { facts: readonly SessionFact[]; handoff: Handoff }

type ScoreContext = { session: StudySession; handoff: Handoff }

export const SCORE_START: ScoreBeat = {
  bank: 'still',
  shown: { points: 0, fortune: scoreLadder.base_fortune },
  arrival: null
}

const SCORE_INPUTS: readonly string[] = [
  'score-swept',
  'score-banked'
] satisfies readonly ScoreInput['type'][]

const SCORING_PHASES: ReadonlySet<SessionRecord['phase']> = new Set(['studying', 'ending'])

export function isScoreInput<T extends { type: string }>(
  event: T
): event is Extract<T, ScoreInput> {
  return SCORE_INPUTS.includes(event.type)
}

export function scoreOn(
  prev: ScoreBeat,
  { session, facts }: ScoreSlice,
  handoff: Handoff = IDLE
): ScoreStep {
  const record = recordOf(session)

  if (!record) return rested(prev, record)

  const bank = bankOn(prev, record, facts)

  if (!SCORING_PHASES.has(record.phase)) return offStage(bank, record)

  const arrival = arrivalOn(bank.state, record, { facts, handoff })

  return chained(bank, arrival)
}

export function isBanking(beat: ScoreBeat): boolean {
  return beat.bank !== 'still'
}

export function scoreAfter(
  prev: ScoreBeat,
  input: ScoreInput,
  { session, handoff }: ScoreContext
): ScoreStep {
  const after = input.type === 'score-swept' ? sweptAfter(prev) : bankedAfter(prev, session)

  if (handoff.phase !== 'idle') return after

  const stranded = scoreSettled(after.state, session)

  return chained(after, stranded)
}

export function scoreSettled(prev: ScoreBeat, session: StudySession): ScoreStep {
  const { arrival } = prev
  const record = recordOf(session)

  if (arrival?.beat !== 'arriving' || !record) return still(prev)

  return sweeping(prev, record, arrival.card_id)
}

function bankOn(prev: ScoreBeat, record: SessionRecord, facts: readonly SessionFact[]): ScoreStep {
  if (facts.some(isBankFact)) return banking(prev, record, facts)
  if (record.phase === 'ending' && prev.bank === 'still') return synced(prev, record)

  return still(prev)
}

function offStage(bank: ScoreStep, record: SessionRecord): ScoreStep {
  if (!isBanking(bank.state)) return rested(bank.state, record)

  const departed = withArrival(bank.state, null)

  return chained(bank, departed)
}

function arrivalOn(
  prev: ScoreBeat,
  record: SessionRecord,
  { facts, handoff }: Arrivals
): ScoreStep {
  if (record.phase !== 'studying') return withArrival(prev, null)

  const served = servedOf(facts)

  if (served === null) return resumed(prev, record)
  if (handoff.phase === 'idle') return sweeping(prev, record, served)

  return withArrival(prev, { card_id: served, beat: 'arriving' })
}

function resumed(prev: ScoreBeat, record: SessionRecord): ScoreStep {
  const card_id = activeId(record)

  if (card_id === null || prev.arrival?.card_id === card_id) return still(prev)

  return withArrival(prev, { card_id, beat: 'swept' })
}

function sweptAfter(prev: ScoreBeat): ScoreStep {
  const { arrival } = prev

  if (arrival?.beat !== 'sweep') return still(prev)

  return withArrival(prev, { ...arrival, beat: 'swept' })
}

function bankedAfter(prev: ScoreBeat, session: StudySession): ScoreStep {
  if (prev.bank === 'still') return still(prev)

  const record = recordOf(session)

  if (!record) return rested(prev, record)

  const shown = shownOf(record)

  return still({ ...prev, bank: 'still', shown })
}

function banking(prev: ScoreBeat, record: SessionRecord, facts: readonly SessionFact[]): ScoreStep {
  const firings = failFiringsOf(facts)
  const to = shownOf(record)
  const bank = firings.length > 0 ? 'firing' : 'counting'
  const crosses_target = crossesTarget(record, prev.shown, to)
  const play: ScoreEffect = {
    kind: 'play-score',
    play: { beat: 'bank', from: prev.shown, to, firings, crosses_target }
  }

  return { state: { ...prev, bank }, effects: [play] }
}

function crossesTarget(record: SessionRecord, from: ScoreShown, to: ScoreShown): boolean {
  const target = targetOf(record.round)

  if (target <= 0) return false

  return !roundResult({ target, ...from }).cleared && roundResult({ target, ...to }).cleared
}

function sweeping(prev: ScoreBeat, record: SessionRecord, card_id: number): ScoreStep {
  const preview = arrivalPreviewOf(record)
  const arriving = preview?.card_id === card_id ? preview : null
  const points = arriving?.points ?? 0
  const firings = arriving?.firings ?? []
  const play: ScoreEffect = {
    kind: 'play-score',
    play: { beat: 'sweep', card_id, points, firings }
  }
  const arrival: ScoreArrival = { card_id, beat: 'sweep' }

  return { state: { ...prev, arrival }, effects: [play] }
}

function synced(prev: ScoreBeat, record: SessionRecord): ScoreStep {
  const shown = shownOf(record)

  if (isSameShown(prev.shown, shown)) return still(prev)

  return still({ ...prev, shown })
}

function rested(prev: ScoreBeat, record: SessionRecord | null): ScoreStep {
  const shown = record ? shownOf(record) : SCORE_START.shown
  const same = isSameShown(prev.shown, shown)

  if (prev.bank === 'still' && prev.arrival === null && same) return still(prev)

  return still({ bank: 'still', shown: same ? prev.shown : shown, arrival: null })
}

function withArrival(prev: ScoreBeat, arrival: ScoreArrival | null): ScoreStep {
  if (arrival === null && prev.arrival === null) return still(prev)

  return still({ ...prev, arrival })
}

function chained(first: ScoreStep, second: ScoreStep): ScoreStep {
  return { state: second.state, effects: [...first.effects, ...second.effects] }
}

function still(state: ScoreBeat): ScoreStep {
  return { state, effects: NO_EFFECTS }
}

function isSameShown(a: ScoreShown, b: ScoreShown): boolean {
  return a.points === b.points && a.fortune === b.fortune
}

function servedOf(facts: readonly SessionFact[]): number | null {
  const served = facts.flatMap((fact) => (isArrival(fact) ? [fact.card_id] : []))

  return served.at(-1) ?? null
}

function isArrival(
  fact: SessionFact
): fact is Extract<SessionFact, { kind: 'card-served' | 'study-started' }> {
  return fact.kind === 'card-served' || fact.kind === 'study-started'
}

function failFiringsOf(facts: readonly SessionFact[]): readonly PayoutFiring[] {
  return facts.flatMap((fact) => (fact.kind === 'fail-fired' ? fact.firings : []))
}

function isBankFact(fact: SessionFact): boolean {
  return fact.kind === 'score-moved'
}

function shownOf({ round }: SessionRecord): ScoreShown {
  return roundScore(round)
}
