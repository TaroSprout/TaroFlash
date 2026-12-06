import { STUDY_REWARDS } from './study.ts'

export { defineReward, occasion, type Reward } from './define.ts'
export {
  bankedClips,
  difficultyFactor,
  PASS_DIFFICULTY_FLOOR,
  POINTS_PER_CLIP,
  POINTS_PER_PASS,
  sessionPlayOccasion,
  sessionScore,
  sessionScoreOccasion,
  sessionSpendOccasion
} from './study.ts'

export const REWARDS = [...STUDY_REWARDS] as const

export type RewardKey = (typeof REWARDS)[number]['key']
