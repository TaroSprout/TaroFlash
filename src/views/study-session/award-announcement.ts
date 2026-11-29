import { closeCall, hotStreak, passClip, type Reward, type RewardKey } from '@shared/rewards'
import type { RewardFinish } from '@/components/reward-card/index.vue'
import type { AwardEffect } from './session-rewards'

export type AwardAnnouncement = {
  key: string
  reward: RewardKey
  amount: number
  step: number
}

export type AwardAppearance = {
  palette: PaletteName
  finish: RewardFinish
}

export type AwardLabel = {
  key: string
  params: Record<string, number>
}

const APPEARANCES: Record<RewardKey, AwardAppearance> = {
  [passClip.key]: { palette: 'teal', finish: 'plain' },
  [closeCall.key]: { palette: 'teal', finish: 'foil' },
  [hotStreak.key]: { palette: 'pink', finish: 'foil' }
}

const REWARDS: Record<AwardEffect['kind'], Reward<RewardKey>> = {
  'award-pass-clip': passClip,
  'award-close-call': closeCall,
  'award-hot-streak': hotStreak
}

const LABELS: Record<RewardKey, AwardLabel> = {
  [passClip.key]: { key: 'study-session.award-announcement.pass-clip-label', params: {} },
  [closeCall.key]: { key: 'study-session.award-announcement.close-call-label', params: {} },
  [hotStreak.key]: { key: 'study-session.award-announcement.hot-streak-label', params: {} }
}

export function announcementOf(effect: AwardEffect, step = 0): AwardAnnouncement | null {
  if (effect.recover) return null

  const { key: reward, amount } = REWARDS[effect.kind]

  return { key: keyOf(effect), reward, amount, step }
}

export function appearanceOf(reward: RewardKey): AwardAppearance {
  return APPEARANCES[reward]
}

export function labelOf(reward: RewardKey): AwardLabel {
  return LABELS[reward]
}

function keyOf(effect: AwardEffect): string {
  if (effect.kind === 'award-pass-clip') return `pass-clip-${effect.count}`
  if (effect.kind === 'award-close-call') return `close-call-${effect.ordinal}`

  return 'hot-streak'
}
