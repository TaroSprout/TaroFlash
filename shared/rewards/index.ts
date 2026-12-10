import { STUDY_REWARDS } from './study.ts'

export { defineReward, occasion, type Reward } from './define.ts'
export { FOIL_POINTS_FACTOR } from './card-mods.ts'
export {
  difficultyFactor,
  HARD_CARD_DIFFICULTY,
  isHardCard,
  PASS_DIFFICULTY_FLOOR,
  passPoints,
  POINTS_PER_PASS,
  type PassForecast
} from './pass-points.ts'
export {
  bankedClips,
  POINTS_PER_CLIP,
  sessionPlayOccasion,
  sessionScore,
  sessionScoreOccasion,
  sessionSpendOccasion
} from './study.ts'

export const REWARDS = [...STUDY_REWARDS] as const

export type RewardKey = (typeof REWARDS)[number]['key']
