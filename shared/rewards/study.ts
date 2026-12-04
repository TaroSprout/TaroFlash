import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

export const sessionScore = defineReward({
  key: 'study.session_score',
  clips_per_pass: 0.2,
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

export function bankedClips({ base, fortune }: { base: number; fortune: number }): number {
  const earned = base * fortune + ROUNDING_SLACK

  return Math.floor(earned)
}
