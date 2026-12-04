import { STUDY_REWARDS } from './study.ts'

export { defineReward, occasion, type Reward } from './define.ts'
export {
  bankedClips,
  emptySessionScore,
  firedKeys,
  scoreAnswer,
  sessionPlayOccasion,
  sessionScore,
  sessionScoreOccasion,
  sessionSpendOccasion,
  type Firing,
  type ScoredAnswer,
  type SessionScore
} from './study.ts'

export const REWARDS = [...STUDY_REWARDS] as const

export type RewardKey = (typeof REWARDS)[number]['key']
