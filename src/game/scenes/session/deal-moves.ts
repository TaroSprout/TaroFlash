import { DEFAULT_MOVE, type Journey, type Move } from '@/game/stage'
import { DURATIONS } from '@/utils/motion/vocabulary'
import type { DealSpot } from './deal-spots'
import { COME_DOWN, FLY_OFF } from './study-moves'

type DealMoveOptions = { is_after_hand: boolean }

const RISE_UP: Move = { duration: DURATIONS[150].s, ease: 'out' }

const MOVES: Record<DealSpot, Move> = {
  above: COME_DOWN,
  centre: COME_DOWN,
  raised: RISE_UP,
  hand: DEFAULT_MOVE
}

export function dealJourneyTo(spot: DealSpot, { is_after_hand }: DealMoveOptions): Journey {
  const move = is_after_hand ? DEFAULT_MOVE : MOVES[spot]

  return { ...move, to: spot }
}

export function pileJourneyTo(slot: number): Journey {
  return { ...FLY_OFF, to: `pile-${slot}` }
}
