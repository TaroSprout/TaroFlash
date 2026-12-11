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

const ROW_LABELS: Record<RewardKey, string> = {
  [scoreLadder.key]: 'session-payout.award-row.score-ladder-label'
}

export const LADDER_SPAN = SCORE_LADDER[SCORE_LADDER.length - 1].reach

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

export function payoutMarks(result: PayoutResult): TrackMark[] {
  if (result.target <= 0) return []

  const target_mark = { at: TARGET_REACH, label: formatCount(result.target) }
  const rung = rungOf(result)

  if (!rung || rung.reach === TARGET_REACH) return [target_mark]

  const rung_mark = { at: rung.reach, label: formatPercent(rung.reach) }

  return [target_mark, rung_mark]
}

function rungOf({ points, fortune, target }: PayoutResult) {
  return ladderRung({ score: points * fortune, target })
}

function percentOf(reach: number): number {
  return Math.round(reach * PERCENT)
}

function formatPercent(reach: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { style: 'percent' })

  return formatter.format(reach)
}
