import { defineReward } from './define.ts'

export const passClip = defineReward({
  key: 'study.pass_clip',
  amount: 1,
  cap: 1
})

export const closeCall = defineReward({
  key: 'study.close_call',
  amount: 1,
  cap: 1
})

export const hotStreak = defineReward({
  key: 'study.hot_streak',
  amount: 1,
  cap: 1
})

export const STUDY_REWARDS = [passClip, closeCall, hotStreak] as const
