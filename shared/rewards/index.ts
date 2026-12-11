import { STUDY_REWARDS } from './study.ts'

export { defineReward, occasion, type Reward } from './define.ts'
export { FOIL_POINTS_FACTOR } from './card-mods.ts'
export {
  cardHardness,
  HARD_CARD_RATING,
  hardnessRating,
  isHardCard,
  lapseRate,
  type LapseRecord
} from './card-hardness.ts'
export {
  NEW_CARD_RISK_RECALL,
  NEW_CARD_ROUND_RECALL,
  passPoints,
  passRisk,
  POINTS_PER_PASS,
  roundRecall,
  type PassForecast
} from './pass-points.ts'
export {
  lootOccasion,
  roundCleared,
  roundClearedOccasion,
  scoreLadder,
  scoreLadderOccasion,
  sessionPlayOccasion,
  sessionSpendOccasion
} from './study.ts'
export {
  bonusClips,
  ladderClips,
  ladderRung,
  roundClearedClips,
  SCORE_LADDER,
  studyBonuses,
  TARGET_REACH,
  type LadderRung,
  type StudyBonus
} from './study-bonuses.ts'

export const REWARDS = [...STUDY_REWARDS] as const

export type RewardKey = (typeof REWARDS)[number]['key']
