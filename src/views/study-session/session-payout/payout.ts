import type { ItemKey } from '@shared/items'
import { ladderRung, SCORE_LADDER, scoreLadder, type RewardKey } from '@shared/rewards'
import type { RoundScore } from '@shared/round'
import { currentLocale } from '@/i18n'
import { formatCount } from '@/utils/number'
import type { TrackMark } from '../session-score/score-track.vue'

export type PayoutResult = {
  points: number
  fortune: number
  target: number
}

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

const TARGET_REACH = 1

const MARK_RANKS = { score: 0, target: 1, rung: 2 } as const

const ROW_LABELS: Record<RewardKey, string> = {
  [scoreLadder.key]: 'session-payout.award-row.score-ladder-label'
}

export const NO_LOOT: readonly PayoutLoot[] = []

export function payoutResultOf(score: RoundScore | null, target: number | null): PayoutResult {
  return {
    points: score?.points ?? 0,
    fortune: score?.fortune ?? scoreLadder.base_fortune,
    target: target ?? 0
  }
}

export function buildAwards(result: PayoutResult): PayoutAward[] {
  const rung = rungOf(result)

  if (!rung) return []

  const percent = percentOf(rung.reach)

  return [{ key: scoreLadder.key, amount: rung.clips, params: { percent } }]
}

export function rowLabelOf(key: RewardKey) {
  return ROW_LABELS[key]
}

export function totalEarned(awards: PayoutAward[]) {
  return awards.reduce((sum, award) => sum + award.amount, 0)
}

export function trackEnd(result: PayoutResult): number {
  const rung = rungOf(result)

  if (result.target <= 0 || !rung || rung.reach < TARGET_REACH) return TARGET_REACH

  const next = SCORE_LADDER.find((step) => step.reach > rung.reach)

  return next?.reach ?? reachOf(result)
}

export function payoutMarks(result: PayoutResult): TrackMark[] {
  if (result.target <= 0) return []

  const target_mark = {
    at: TARGET_REACH,
    label: formatCount(result.target),
    rank: MARK_RANKS.target,
    is_milestone: true
  }
  const score_mark = {
    at: reachOf(result),
    label: scoreLabelOf(result),
    rank: MARK_RANKS.score,
    is_milestone: false
  }
  const rung = rungOf(result)

  if (!rung || rung.reach === TARGET_REACH) return [target_mark, score_mark]

  const rung_mark = {
    at: rung.reach,
    label: formatPercent(rung.reach),
    rank: MARK_RANKS.rung,
    is_milestone: true
  }

  return [target_mark, rung_mark, score_mark]
}

function rungOf(result: PayoutResult) {
  const score = scoreOf(result)

  return ladderRung({ score, target: result.target })
}

function scoreOf({ points, fortune }: PayoutResult): number {
  return points * fortune
}

function reachOf(result: PayoutResult): number {
  return scoreOf(result) / result.target
}

function scoreLabelOf(result: PayoutResult): string {
  const score = scoreOf(result)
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
