import type { Grade } from 'ts-fsrs'
import type { PayoutFiring } from '@shared/powerups'
import type { RoundStanding } from '@/composables/study-session'
import type { SfxRole } from '@/sfx/roles'

export type FlingEffect = { kind: 'fling'; grade: Grade }

export type SfxEffect = { kind: 'sfx'; id: SfxRole }

export type ScoreShown = { points: number; fortune: number }

export type SweepPlay = {
  beat: 'sweep'
  card_id: number
  points: number
  firings: readonly PayoutFiring[]
}

export type BankPlay = {
  beat: 'bank'
  from: RoundStanding
  to: RoundStanding
  firings: readonly PayoutFiring[]
  crosses_target: boolean
}

export type ScorePlay = SweepPlay | BankPlay

export type ScoreEffect = { kind: 'play-score'; play: ScorePlay }

export type PathPlay = 'glide' | 'shake'

export type PathEffect = { kind: 'play-round-path'; play: PathPlay }
