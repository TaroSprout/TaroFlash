import type { SfxRole } from '@/sfx/roles'
import {
  cleanSweep,
  lastCard,
  roundCleared,
  scoreLadder,
  synergy,
  type RewardKey
} from '@shared/rewards'

export type PayoutAward = {
  key: RewardKey
  amount: number
}

const DEAL_SFX = [
  'payout.deal-1',
  'payout.deal-2',
  'payout.deal-3',
  'payout.deal-4',
  'payout.deal-5'
] as const satisfies readonly SfxRole[]

const LABELS: Record<RewardKey, string> = {
  [scoreLadder.key]: 'session-payout.session-score-card-label',
  [roundCleared.key]: 'session-payout.award-row.round-cleared-label',
  [cleanSweep.key]: 'session-payout.award-row.clean-sweep-label',
  [lastCard.key]: 'session-payout.award-row.last-card-label',
  [synergy.key]: 'session-payout.award-row.synergy-label'
}

export function payoutLabelOf(key: RewardKey) {
  return LABELS[key]
}

export function dealSfx(step: number): SfxRole {
  const rung = Math.min(step, DEAL_SFX.length - 1)

  return DEAL_SFX[rung]!
}
