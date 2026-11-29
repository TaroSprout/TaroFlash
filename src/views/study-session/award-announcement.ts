import { closeCall, hotStreak, passClip, type Reward, type RewardKey } from '@shared/rewards'
import type { RewardFinish } from '@/components/reward-card/index.vue'
import type { AwardEffect } from './session-rewards'

export type AwardKind = AwardEffect['kind']

export type AwardAnnouncement = {
  key: string
  kind: AwardKind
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

const APPEARANCES: Record<AwardKind, AwardAppearance> = {
  'award-pass-clip': { palette: 'teal', finish: 'plain' },
  'award-close-call': { palette: 'teal', finish: 'foil' },
  'award-hot-streak': { palette: 'pink', finish: 'foil' }
}

const REWARDS: Record<AwardKind, Reward<RewardKey>> = {
  'award-pass-clip': passClip,
  'award-close-call': closeCall,
  'award-hot-streak': hotStreak
}

const LABELS: Record<AwardKind, AwardLabel> = {
  'award-pass-clip': { key: 'study-session.award-announcement.pass-clip-label', params: {} },
  'award-close-call': { key: 'study-session.award-announcement.close-call-label', params: {} },
  'award-hot-streak': { key: 'study-session.award-announcement.hot-streak-label', params: {} }
}

export function announcementOf(effect: AwardEffect, step = 0): AwardAnnouncement | null {
  if (effect.recover) return null

  const amount = REWARDS[effect.kind].amount

  return { key: keyOf(effect), kind: effect.kind, amount, step }
}

export function appearanceOf(kind: AwardKind): AwardAppearance {
  return APPEARANCES[kind]
}

export function labelOf(kind: AwardKind): AwardLabel {
  return LABELS[kind]
}

function keyOf(effect: AwardEffect): string {
  if (effect.kind === 'award-pass-clip') return `pass-clip-${effect.count}`
  if (effect.kind === 'award-close-call') return `close-call-${effect.ordinal}`

  return 'hot-streak'
}
