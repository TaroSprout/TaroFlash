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

export const lastCard = defineReward({
  key: 'study.last_card',
  clips: 5
})

export const synergy = defineReward({
  key: 'study.synergy'
})

export const STUDY_REWARDS = [scoreLadder, roundCleared, lastCard, synergy] as const

export function scoreLadderOccasion(session_id: string): string {
  return occasion('session', session_id, 'ladder')
}

export function roundClearedOccasion(session_id: string): string {
  return occasion('session', session_id, 'cleared')
}

export function lastCardOccasion(session_id: string): string {
  return occasion('session', session_id, 'last-card')
}

export function synergyOccasion(session_id: string): string {
  return occasion('session', session_id, 'synergy')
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
