import type { Grade } from 'ts-fsrs'
import type { PayoutStep } from '@type/study-session'
import type { RoundStanding } from '@/composables/study-session'
import type { SfxRole } from '@/sfx/roles'

export type FlingEffect = { kind: 'fling'; grade: Grade }

export type SfxEffect = { kind: 'sfx'; id: SfxRole }

export type SweepPlay = {
  beat: 'sweep'
  card_id: string
  points: number
  steps: readonly PayoutStep[]
}

export type BankPlay = {
  beat: 'bank'
  from: RoundStanding
  to: RoundStanding
  steps: readonly PayoutStep[]
  crosses_target: boolean
}

export type ScorePlay = SweepPlay | BankPlay

export type ScoreEffect = { kind: 'play-score'; play: ScorePlay }

export type PathPlay = 'glide' | 'shake'

export type PathEffect = { kind: 'play-round-path'; play: PathPlay }
