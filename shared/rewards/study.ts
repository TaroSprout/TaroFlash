import { defineReward } from './define.ts'

export const sessionScore = defineReward({
  key: 'study.session_score',
  amount: 0
})

export const STUDY_REWARDS = [sessionScore] as const
