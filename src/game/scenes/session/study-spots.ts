import { LARGE_CARD } from '@/game/components/card-size'
import { currentCard } from '@/game/session/round'
import type { Session } from '@/game/session/machine'
import { centreSpot, type Placement, type SpotOptions, type TableSpace } from '@/game/stage'

export type StudySpot = 'waiting' | 'current' | 'passed' | 'failed'

const OFFSTAGE_TILT = 45

export function spotOf({ phase, round }: Session, card_id: string): StudySpot {
  const answer = round.history.find((event) => event.card_id === card_id)

  if (answer) return answer.passed ? 'passed' : 'failed'

  const is_current = phase === 'studying' && currentCard(round)?.card_id === card_id

  return is_current ? 'current' : 'waiting'
}

export function placementOf(
  spot: StudySpot,
  space: TableSpace,
  options: SpotOptions
): Omit<Placement, 'depth'> {
  const centre = { ...centreSpot(space, options), tilt: 0, scale: 1 }
  const offstage = space.width + LARGE_CARD.width

  switch (spot) {
    case 'current':
      return centre
    case 'waiting':
      return { ...centre, y: -LARGE_CARD.height }
    case 'passed':
      return { ...centre, x: centre.x + offstage, tilt: OFFSTAGE_TILT }
    case 'failed':
      return { ...centre, x: centre.x - offstage, tilt: -OFFSTAGE_TILT }
  }
}
