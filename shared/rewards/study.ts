import { defineReward, occasion } from './define.ts'

export const scoreLadder = defineReward({
  key: 'study.score_ladder',
  base_fortune: 1
})

export const roundCleared = defineReward({
  key: 'study.round_cleared',
  base_clips: 10,
  clips_per_tier: 3
})

export const STUDY_REWARDS = [scoreLadder, roundCleared] as const

export function scoreLadderOccasion(session_id: string): string {
  return occasion('session', session_id, 'ladder')
}

export function roundClearedOccasion(session_id: string): string {
  return occasion('session', session_id, 'cleared')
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

export function lootOccasion(session_id: string, index: number): string {
  return occasion('session', session_id, 'loot', index)
}
