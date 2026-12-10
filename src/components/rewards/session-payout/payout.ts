import type { SfxRole } from '@/sfx/roles'
import { sessionScore, type RewardKey } from '@shared/rewards'

export type PayoutAward = {
  key: RewardKey
  amount: number
}

export type PayoutBalance = {
  before: number
  after: number
}

export type PayoutEntrance = 'deal' | 'rest'

export type PayoutStage = PayoutEntrance | 'cash'

const DEAL_SFX = [
  'payout.deal-1',
  'payout.deal-2',
  'payout.deal-3',
  'payout.deal-4',
  'payout.deal-5'
] as const satisfies readonly SfxRole[]

const LABELS: Record<RewardKey, string> = {
  [sessionScore.key]: 'session-payout.session-score-card-label'
}

export function buildAwards(clips: number): PayoutAward[] {
  if (clips <= 0) return []

  return [{ key: sessionScore.key, amount: clips }]
}

export function payoutLabelOf(key: RewardKey) {
  return LABELS[key]
}

export function totalEarned(awards: PayoutAward[]) {
  return awards.reduce((sum, award) => sum + award.amount, 0)
}

export function payoutBalance(balance: number | null, awards: PayoutAward[]): PayoutBalance | null {
  if (balance === null) return null

  const before = Math.max(0, balance - totalEarned(awards))

  return { before, after: balance }
}

export function dealSfx(step: number): SfxRole {
  const rung = Math.min(step, DEAL_SFX.length - 1)

  return DEAL_SFX[rung]!
}
