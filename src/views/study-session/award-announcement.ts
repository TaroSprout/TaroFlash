import { closeCall, hotStreak, passClip, type Reward, type RewardKey } from '@shared/rewards'
import type { AwardEffect } from './session-rewards'

export type AwardAnnouncement = {
  key: string
  reward: RewardKey
  amount: number
  step: number
}

export type AnnouncementQueue = {
  queue: readonly AwardAnnouncement[]
  burst: number
}

export type AwardLabel = {
  key: string
  params: Record<string, number>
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

export const NO_ANNOUNCEMENTS: AnnouncementQueue = { queue: [], burst: 0 }

export function enqueueAwards(
  announcements: AnnouncementQueue,
  awards: readonly AwardEffect[]
): AnnouncementQueue {
  return awards.reduce(enqueueAward, announcements)
}

export function settleAnnouncement(announcements: AnnouncementQueue): AnnouncementQueue {
  const queue = announcements.queue.slice(1)

  if (queue.length === 0) return NO_ANNOUNCEMENTS

  return { ...announcements, queue }
}

export function currentAnnouncement(announcements: AnnouncementQueue): AwardAnnouncement | null {
  return announcements.queue[0] ?? null
}

export function announcementOf(effect: AwardEffect, step = 0): AwardAnnouncement | null {
  if (effect.recover) return null

  const { key: reward, amount } = REWARDS[effect.kind]

  return { key: keyOf(effect), reward, amount, step }
}

export function labelOf(reward: RewardKey): AwardLabel {
  return LABELS[reward]
}

function enqueueAward(announcements: AnnouncementQueue, effect: AwardEffect): AnnouncementQueue {
  const announcement = announcementOf(effect, announcements.burst)

  if (!announcement) return announcements

  const queue = [...announcements.queue, announcement]

  return { queue, burst: announcements.burst + 1 }
}

function keyOf(effect: AwardEffect): string {
  if (effect.kind === 'award-pass-clip') return `pass-clip-${effect.count}`
  if (effect.kind === 'award-close-call') return `close-call-${effect.ordinal}`

  return 'hot-streak'
}
