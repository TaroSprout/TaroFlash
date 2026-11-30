import { State, TypeConvert, type FSRS } from 'ts-fsrs'
import { hotStreakTarget, passClipThresholds } from '@/utils/study-rewards/targets'
import { passesOf } from './session-progress'
import type { ReviewEntry, SessionRecord } from './session-record'
import type { AwardFact } from './session-facts'

export const CLOSE_CALL_RETRIEVABILITY = 0.7
export const MAX_CLOSE_CALLS = 2

export type StudyAwards = {
  pass_clips: number[]
  close_calls: number
  hot_streak: boolean
}

export type EarnedAwards = {
  awarded: StudyAwards
  facts: AwardFact[]
}

export type AwardEffect = AwardFact & { session_id: string }

const NO_AWARDS: StudyAwards = { pass_clips: [], close_calls: 0, hot_streak: false }

const AWARD_KINDS: readonly string[] = [
  'award-pass-clip',
  'award-close-call',
  'award-hot-streak'
] satisfies readonly AwardEffect['kind'][]

export function isAwardEffect<T extends { kind: string }>(
  effect: T
): effect is Extract<T, { kind: AwardEffect['kind'] }> {
  return AWARD_KINDS.includes(effect.kind)
}

export function reviewRetrievability(card: Card, scheduler: FSRS, now: Date): number | undefined {
  if (!card.review) return undefined
  if (TypeConvert.state(card.review.state) !== State.Review) return undefined

  return scheduler.get_retrievability(card.review, now, false)
}

export function awardsOf(record: SessionRecord): StudyAwards {
  const pass_count = passesOf(record).length
  const close_calls = record.entries.filter(isCloseCall).length

  return {
    pass_clips: passClipThresholds(record.session_id, pass_count),
    close_calls: Math.min(close_calls, MAX_CLOSE_CALLS),
    hot_streak: reachesHotStreak(record)
  }
}

export function heldAwardsOf(record: SessionRecord): StudyAwards {
  const owed = awardsOf(record)

  return atLeast(record.awarded ?? NO_AWARDS, owed)
}

export function earnedAwards(before: SessionRecord, after: SessionRecord): EarnedAwards {
  const earned = heldAwardsOf(before)
  const owed = awardsOf(after)
  const awarded = atLeast(earned, owed)

  return { awarded, facts: awardFacts(earned, awarded, false) }
}

export function recoveredAwards(record: SessionRecord): AwardFact[] {
  const owed = heldAwardsOf(record)

  return awardFacts(NO_AWARDS, owed, true)
}

function atLeast(held: StudyAwards, owed: StudyAwards): StudyAwards {
  const longer = owed.pass_clips.length > held.pass_clips.length

  return {
    pass_clips: longer ? owed.pass_clips : held.pass_clips,
    close_calls: Math.max(held.close_calls, owed.close_calls),
    hot_streak: held.hot_streak || owed.hot_streak
  }
}

function awardFacts(from: StudyAwards, to: StudyAwards, recover: boolean): AwardFact[] {
  const counts = to.pass_clips.slice(from.pass_clips.length)
  const clips = counts.map((count): AwardFact => ({ kind: 'award-pass-clip', count, recover }))
  const ordinals = Array.from({ length: to.close_calls - from.close_calls }, (_, index) => {
    return from.close_calls + index + 1
  })
  const close_calls = ordinals.map(
    (ordinal): AwardFact => ({ kind: 'award-close-call', ordinal, recover })
  )
  const streak: AwardFact[] =
    to.hot_streak && !from.hot_streak ? [{ kind: 'award-hot-streak', recover }] : []

  return [...clips, ...close_calls, ...streak]
}

function isCloseCall(entry: ReviewEntry): boolean {
  const { retrievability } = entry

  if (!entry.result.passed || retrievability === undefined) return false

  return retrievability < CLOSE_CALL_RETRIEVABILITY
}

function reachesHotStreak(record: SessionRecord): boolean {
  const target = hotStreakTarget(record.session_id)
  let run = new Set<number>()

  for (const { card_id, passed } of record.answers) {
    run = passed ? run.add(card_id) : new Set()

    if (run.size >= target) return true
  }

  return false
}
