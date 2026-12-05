import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

export const POINTS_PER_PASS = 20
export const POINTS_PER_CLIP = 100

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

export function bankedClips({ points, fortune }: { points: number; fortune: number }): number {
  const earned = (points * fortune) / POINTS_PER_CLIP + ROUNDING_SLACK

  return Math.floor(earned)
}
