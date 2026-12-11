import { roundCleared, scoreLadder } from './study.ts'

const ROUNDING_SLACK = 1e-9

export const TARGET_REACH = 1

export const SCORE_LADDER = [
  { reach: 0.25, clips: 2 },
  { reach: 0.5, clips: 4 },
  { reach: 0.75, clips: 6 },
  { reach: 1.1, clips: 2 },
  { reach: 1.25, clips: 5 },
  { reach: 1.5, clips: 10 }
] as const

export type LadderRung = (typeof SCORE_LADDER)[number]

export type StudyBonus =
  | { key: typeof roundCleared.key; clips: number }
  | { key: typeof scoreLadder.key; clips: number; reach: number }

type LadderResult = { score: number; target: number; cleared: boolean }

export function ladderRung({ score, target, cleared }: LadderResult): LadderRung | undefined {
  if (target <= 0 || score <= 0) return undefined

  const side = SCORE_LADDER.filter((step) => step.reach > TARGET_REACH === cleared)
  const reached = side.filter((step) => score + ROUNDING_SLACK >= target * step.reach)

  return reached.at(-1)
}

export function ladderClips(result: LadderResult): number {
  return ladderRung(result)?.clips ?? 0
}

export function roundClearedClips(clear_tier: number): number {
  return roundCleared.base_clips + roundCleared.clips_per_tier * clear_tier
}

export function bonusClips(bonuses: readonly StudyBonus[]): number {
  return bonuses.reduce((sum, bonus) => sum + bonus.clips, 0)
}

export function studyBonuses(result: LadderResult, clear_tier: number): StudyBonus[] {
  const rung = ladderRung(result)
  const cleared: StudyBonus[] = isCleared(result)
    ? [{ key: roundCleared.key, clips: roundClearedClips(clear_tier) }]
    : []
  const ladder: StudyBonus[] = rung
    ? [{ key: scoreLadder.key, clips: rung.clips, reach: rung.reach }]
    : []

  return [...cleared, ...ladder]
}

function isCleared({ cleared, target }: LadderResult): boolean {
  return cleared && target > 0
}
