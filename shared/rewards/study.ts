import { defineReward, occasion } from './define.ts'

export const sessionScore = defineReward({
  key: 'study.session_score',
  clips_per_pass: 0.2,
  base_fortune: 1
})

export const STUDY_REWARDS = [sessionScore] as const

export function sessionScoreOccasion(session_id: string): string {
  return occasion('session', session_id, 'score')
}

export function bankedClips({ base, fortune }: { base: number; fortune: number }): number {
  return Math.floor(base * fortune)
}
