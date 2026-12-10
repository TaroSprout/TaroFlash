import { sessionScore } from '@shared/rewards'
import {
  NO_EFFECTS,
  type ScoreEffect,
  type ScoreShown,
  type SliceInput,
  type Step
} from './session-effects'
import type { SessionFact } from './session-facts'
import { arrivalPreviewOf } from './session-powerups'
import { activeId, recordOf } from './session-progress'
import type { SessionRecord } from './session-record-types'
import type { ScoreInput, StudySession } from './session-types'

export type ScoreBeat = {
  beat: 'sweep' | 'pending' | 'bank' | 'rest'
  card_id: number | null
  shown: ScoreShown
}

export type ScoreStep = Step<ScoreBeat, ScoreEffect>

export const SCORE_START: ScoreBeat = {
  beat: 'rest',
  card_id: null,
  shown: { points: 0, fortune: sessionScore.base_fortune }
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

export function scoreOn(prev: ScoreBeat, { session, facts }: Omit<SliceInput, 'at'>): ScoreStep {
  const record = recordOf(session)

  if (!record || !SCORING_PHASES.has(record.phase)) return rested(prev, record)

  const served = servedOf(facts)

  if (facts.some(isBankFact)) return banking(prev, record, served)
  if (served !== null) return sweeping(record, served)
  if (record.phase === 'ending' && prev.beat !== 'bank') return rested(prev, record)

  return still(prev)
}

export function scoreAfter(prev: ScoreBeat, session: StudySession, input: ScoreInput): ScoreStep {
  if (input.type === 'score-swept') return sweptAfter(prev)
  if (prev.beat !== 'bank') return still(prev)

  const record = recordOf(session)

  if (!record) return rested(prev, record)
  if (prev.card_id !== null) return sweeping(record, prev.card_id)

  return bankedRest(record)
}

function sweptAfter(prev: ScoreBeat): ScoreStep {
  if (prev.beat !== 'sweep') return still(prev)

  return still({ ...prev, beat: 'pending' })
}

function bankedRest(record: SessionRecord): ScoreStep {
  const card_id = activeId(record)
  const shown = shownOf(record)

  return still({ beat: 'rest', card_id, shown })
}

function banking(prev: ScoreBeat, record: SessionRecord, served: number | null): ScoreStep {
  const to = shownOf(record)
  const play: ScoreEffect = { kind: 'play-score', play: { beat: 'bank', from: prev.shown, to } }

  return { state: { ...prev, beat: 'bank', card_id: served }, effects: [play] }
}

function sweeping(record: SessionRecord, card_id: number): ScoreStep {
  const preview = arrivalPreviewOf(record)
  const firings = preview?.card_id === card_id ? preview.firings : []
  const play: ScoreEffect = { kind: 'play-score', play: { beat: 'sweep', card_id, firings } }

  return { state: { beat: 'sweep', card_id, shown: shownOf(record) }, effects: [play] }
}

function rested(prev: ScoreBeat, record: SessionRecord | null): ScoreStep {
  const shown = record ? shownOf(record) : SCORE_START.shown
  const same = prev.shown.points === shown.points && prev.shown.fortune === shown.fortune

  if (prev.beat === 'rest' && prev.card_id === null && same) return still(prev)

  return still({ beat: 'rest', card_id: null, shown: same ? prev.shown : shown })
}

function still(state: ScoreBeat): ScoreStep {
  return { state, effects: NO_EFFECTS }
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

function isBankFact(fact: SessionFact): boolean {
  return fact.kind === 'score-moved' || fact.kind === 'spend-play'
}

function shownOf({ score }: SessionRecord): ScoreShown {
  return { points: score.points, fortune: score.fortune }
}
