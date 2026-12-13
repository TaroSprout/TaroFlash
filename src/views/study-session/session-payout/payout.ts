import type { ItemKey } from '@shared/items'
import type { PowerUpKey } from '@shared/powerups'
import {
  cleanSweep,
  lastCard,
  roundCleared,
  SCORE_LADDER,
  scoreLadder,
  synergy,
  TARGET_REACH,
  type RewardKey,
  type StudyBonus
} from '@shared/rewards'
import type { RoundOutcome, RoundScore } from '@/composables/study-session'
import { currentLocale } from '@/i18n'
import { formatCount } from '@/utils/number'
import type { TrackMark } from '../session-score/score-track.vue'

export type PayoutResult = {
  points: number
  fortune: number
  score: number
  target: number
  reached_target: boolean
  rung_reach: number | null
}

type PayoutStanding = Omit<PayoutResult, keyof RoundScore>

export type PayoutAward = {
  key: RewardKey
  amount: number
  params: Record<string, number>
}

export type PayoutLoot = {
  key: ItemKey
  count: number
}

export type PayoutEntrance = 'deal' | 'rest'

export type PayoutStage = PayoutEntrance | 'cash'

const PERCENT = 100

const MARK_RANKS = { score: 0, target: 1, rung: 2 } as const

const NO_SCORE: RoundScore = { points: 0, fortune: scoreLadder.base_fortune }

const NO_STANDING: PayoutStanding = {
  score: 0,
  target: 0,
  reached_target: false,
  rung_reach: null
}

const ROW_LABELS: Record<RewardKey, string> = {
  [scoreLadder.key]: 'session-payout.award-row.score-ladder-label',
  [roundCleared.key]: 'session-payout.award-row.round-cleared-label',
  [cleanSweep.key]: 'session-payout.award-row.clean-sweep-label',
  [lastCard.key]: 'session-payout.award-row.last-card-label',
  [synergy.key]: 'session-payout.award-row.synergy-label'
}

export function payoutResultOf(
  outcome: RoundOutcome | null,
  session_score: RoundScore | null
): PayoutResult {
  const { points, fortune } = session_score ?? NO_SCORE
  const standing = outcome ? standingOf(outcome) : NO_STANDING

  return { points, fortune, ...standing }
}

export function buildAwards(bonuses: readonly StudyBonus[]): PayoutAward[] {
  return bonuses.map(awardOf)
}

export function buildLoot(drops: readonly PowerUpKey[]): PayoutLoot[] {
  const counts = new Map<PowerUpKey, number>()

  for (const key of drops) counts.set(key, (counts.get(key) ?? 0) + 1)

  return [...counts].map(([key, count]) => ({ key, count }))
}

export function rowLabelOf(key: RewardKey) {
  return ROW_LABELS[key]
}

export function trackEnd(result: PayoutResult): number {
  if (result.target <= 0 || !result.reached_target) return TARGET_REACH

  const start = result.rung_reach ?? TARGET_REACH
  const next = SCORE_LADDER.find((step) => step.reach > start)

  return next?.reach ?? reachOf(result)
}

export function payoutMarks(result: PayoutResult): TrackMark[] {
  if (result.target <= 0) return []

  const target_mark = {
    at: TARGET_REACH,
    label: formatCount(result.target),
    rank: MARK_RANKS.target,
    is_milestone: true,
    icon: 'award'
  }
  const score_mark = {
    at: reachOf(result),
    label: scoreLabelOf(result),
    rank: MARK_RANKS.score,
    is_milestone: false,
    icon: 'star'
  }
  const { rung_reach } = result

  if (rung_reach === null) return [target_mark, score_mark]

  const rung_mark = {
    at: rung_reach,
    label: formatPercent(rung_reach),
    rank: MARK_RANKS.rung,
    is_milestone: true
  }

  return [target_mark, rung_mark, score_mark]
}

function awardOf(bonus: StudyBonus): PayoutAward {
  if (bonus.key !== scoreLadder.key) return { key: bonus.key, amount: bonus.clips, params: {} }

  const percent = percentOf(bonus.reach)

  return { key: bonus.key, amount: bonus.clips, params: { percent } }
}

function standingOf({ result, reached_target, bonuses }: RoundOutcome): PayoutStanding {
  const { score, target } = result
  const rung_reach = rungReachOf(bonuses)

  return { score, target, reached_target, rung_reach }
}

function rungReachOf(bonuses: readonly StudyBonus[]): number | null {
  const ladder = bonuses.find((bonus) => bonus.key === scoreLadder.key)

  return ladder?.reach ?? null
}

function reachOf({ score, target }: PayoutResult): number {
  return score / target
}

function scoreLabelOf({ score }: PayoutResult): string {
  const whole = Math.floor(score)

  return formatCount(whole)
}

function percentOf(reach: number): number {
  return Math.round(reach * PERCENT)
}

function formatPercent(reach: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { style: 'percent' })

  return formatter.format(reach)
}
