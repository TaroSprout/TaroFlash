import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 10
const NEW_CARD_DIFFICULTY = (MIN_DIFFICULTY + MAX_DIFFICULTY) / 2

export const POINTS_PER_PASS = 20
export const POINTS_PER_CLIP = 60
export const PASS_DIFFICULTY_FLOOR = 0.25

export const sessionScore = defineReward({
  key: 'study.session_score',
  base_fortune: 1
})

export const STUDY_REWARDS = [sessionScore] as const

export function sessionScoreOccasion(session_id: string): string {
  return occasion('session', session_id, 'score')
}

export function sessionSpendOccasion(session_id: string): string {
  return occasion('session', session_id, 'spend')
}

export function sessionPlayOccasion(
  session_id: string,
  play_index: number,
  charge_index: number
): string {
  return occasion('session', session_id, 'play', play_index, charge_index)
}

export function difficultyFactor(difficulty: number | undefined): number {
  const level = difficulty ?? NEW_CARD_DIFFICULTY
  const floored = Math.max(MIN_DIFFICULTY, level)
  const clamped = Math.min(MAX_DIFFICULTY, floored)
  const span = (clamped - MIN_DIFFICULTY) / (MAX_DIFFICULTY - MIN_DIFFICULTY)

  return PASS_DIFFICULTY_FLOOR + (1 - PASS_DIFFICULTY_FLOOR) * span
}

export function bankedClips({ points, fortune }: { points: number; fortune: number }): number {
  const earned = (points * fortune) / POINTS_PER_CLIP + ROUNDING_SLACK

  return Math.floor(earned)
}
