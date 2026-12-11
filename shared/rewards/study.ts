import { defineReward, occasion } from './define.ts'

const ROUNDING_SLACK = 1e-9

export const scoreLadder = defineReward({
  key: 'study.score_ladder',
  base_fortune: 1
})

export const STUDY_REWARDS = [scoreLadder] as const

export const SCORE_LADDER = [
  { reach: 0.25, clips: 2 },
  { reach: 0.5, clips: 4 },
  { reach: 0.75, clips: 6 },
  { reach: 1, clips: 10 },
  { reach: 1.1, clips: 12 },
  { reach: 1.25, clips: 15 },
  { reach: 1.5, clips: 20 }
] as const

export type LadderRung = (typeof SCORE_LADDER)[number]

type LadderResult = { score: number; target: number }

export function scoreLadderOccasion(session_id: string): string {
  return occasion('session', session_id, 'ladder')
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

export function ladderRung({ score, target }: LadderResult): LadderRung | undefined {
  if (target <= 0 || score <= 0) return undefined

  const reached = SCORE_LADDER.filter((step) => score + ROUNDING_SLACK >= target * step.reach)

  return reached.at(-1)
}

export function ladderClips(result: LadderResult): number {
  return ladderRung(result)?.clips ?? 0
}
