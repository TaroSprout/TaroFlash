import { defineReward } from './define.ts'

export const scoreLadder = defineReward({
  key: 'study.score_ladder',
  base_fortune: 1
})

export const roundCleared = defineReward({
  key: 'study.round_cleared',
  base_clips: 10,
  clips_per_tier: 3
})

export const cleanSweep = defineReward({
  key: 'study.clean_sweep',
  clips: 10
})

export const lastCard = defineReward({
  key: 'study.last_card',
  clips: 5
})

export const synergy = defineReward({
  key: 'study.synergy'
})

export const STUDY_REWARDS = [scoreLadder, roundCleared, cleanSweep, lastCard, synergy] as const
