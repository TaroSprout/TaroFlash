import { STUDY_REWARDS } from './study.ts'
export { sessionPlayOccasion, sessionSpendOccasion } from './session-spend.ts'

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
  basePoints,
  foilFactor,
  NEW_CARD_RISK_RECALL,
  NEW_CARD_ROUND_RECALL,
  passPoints,
  passRisk,
  POINTS_PER_PASS,
  roundRecall,
  type PassForecast
} from './pass-points.ts'
export { cleanSweep, lastCard, roundCleared, scoreLadder, synergy } from './study.ts'
export {
  cleanSweepOccasion,
  lastCardOccasion,
  lootOccasion,
  roundClearedOccasion,
  scoreLadderOccasion,
  synergyOccasion
} from './study-occasions.ts'
export {
  bonusClips,
  ladderClips,
  ladderRung,
  roundClearedClips,
  SCORE_LADDER,
  studyBonuses,
  SYNERGY_STEPS,
  synergyStep,
  TARGET_REACH,
  type LadderRung,
  type RoundMoments,
  type StudyBonus,
  type SynergyStep
} from './study-bonuses.ts'

export const REWARDS = [...STUDY_REWARDS] as const

export type RewardKey = (typeof REWARDS)[number]['key']
