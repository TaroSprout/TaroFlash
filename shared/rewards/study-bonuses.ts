import { cleanSweep, lastCard, roundCleared, scoreLadder, synergy } from './study.ts'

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

export const SYNERGY_STEPS = [
  { count: 2, clips: 2 },
  { count: 3, clips: 4 },
  { count: 4, clips: 6 }
] as const

export type LadderRung = (typeof SCORE_LADDER)[number]

export type SynergyStep = (typeof SYNERGY_STEPS)[number]

export type StudyBonus =
  | { key: typeof roundCleared.key; clips: number }
  | { key: typeof cleanSweep.key; clips: number }
  | { key: typeof scoreLadder.key; clips: number; reach: number }
  | { key: typeof lastCard.key; clips: number }
  | { key: typeof synergy.key; clips: number; count: number }

export type RoundMoments = {
  clear_tier: number
  clean_sweep: boolean
  last_card: boolean
  best_synergy: number
}

type LadderResult = { score: number; target: number; cleared: boolean }

export function ladderRung({ score, target, cleared }: LadderResult): LadderRung | undefined {
  if (target <= 0 || score <= 0) return undefined

  const side = SCORE_LADDER.filter((step) => step.reach > TARGET_REACH === cleared)
  const reached = side.filter((step) => score + ROUNDING_SLACK >= target * step.reach)

  return reached.at(-1)
}

export function synergyStep(best: number): SynergyStep | undefined {
  const reached = SYNERGY_STEPS.filter((step) => best >= step.count)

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

export function studyBonuses(result: LadderResult, moments: RoundMoments): StudyBonus[] {
  const reached = isCleared(result)
  const is_cleared = reached || moments.clean_sweep
  const rung = ladderRung(result)
  const step = synergyStep(moments.best_synergy)
  const cleared: StudyBonus[] = is_cleared
    ? [{ key: roundCleared.key, clips: roundClearedClips(moments.clear_tier) }]
    : []
  const swept: StudyBonus[] = moments.clean_sweep
    ? [{ key: cleanSweep.key, clips: cleanSweep.clips }]
    : []
  const ladder: StudyBonus[] = rung
    ? [{ key: scoreLadder.key, clips: rung.clips, reach: rung.reach }]
    : []
  const last: StudyBonus[] =
    reached && moments.last_card ? [{ key: lastCard.key, clips: lastCard.clips }] : []
  const synergized: StudyBonus[] = step
    ? [{ key: synergy.key, clips: step.clips, count: moments.best_synergy }]
    : []

  return [...cleared, ...swept, ...ladder, ...last, ...synergized]
}

function isCleared({ cleared, target }: LadderResult): boolean {
  return cleared && target > 0
}
