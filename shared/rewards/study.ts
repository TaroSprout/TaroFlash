import { defineReward } from './define.ts'

export const cardPassed = defineReward({
  key: 'study.card_passed',
  amount: 1,
  cap: 1
})

export const sessionCompletionBonus = defineReward({
  key: 'study.session_completion_bonus',
  amount: 0,
  cap: 100
})

export const STUDY_REWARDS = [cardPassed, sessionCompletionBonus] as const
