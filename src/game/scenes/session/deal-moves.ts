import type { Journey, Move } from '@/game/stage'
import { DURATIONS } from '@/utils/motion/vocabulary'
import type { DealSpot } from './deal-spots'
import { COME_DOWN, FLY_OFF } from './study-moves'

const RISE_UP: Move = { duration: DURATIONS[150].s, ease: 'out' }

const MOVES: Record<DealSpot, Move> = {
  above: COME_DOWN,
  centre: COME_DOWN,
  raised: RISE_UP
}

export function dealJourneyTo(spot: DealSpot): Journey {
  return { ...MOVES[spot], to: spot }
}

export function pileJourneyTo(slot: number): Journey {
  return { ...FLY_OFF, to: `pile-${slot}` }
}
