import { LARGE_CARD, largeCardScale } from '@/game/components/card-size'
import { currentCard } from '@/game/session/round'
import type { Session } from '@/game/session/machine'
import { centreSpot, type Placement, type SpotOptions, type TableSpace } from '@/game/stage'
import { isNarrow } from './corner-spots'

export type StudySpot = 'waiting' | 'current' | 'passed' | 'failed'

const OFFSTAGE_TILT = 45
const NARROW_DROP = 23.2
const HIGHEST_BELOW_SCORE = 314.7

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
  const scale = largeCardScale(space.width)
  const centre = { ...studiedSpot(space, options), tilt: 0, scale }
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

function studiedSpot(space: TableSpace, options: SpotOptions) {
  const centre = centreSpot(space, options)
  const is_upright = space.height > space.width

  if (!isNarrow(space) || !is_upright) return centre

  return { ...centre, y: Math.max(centre.y + NARROW_DROP, HIGHEST_BELOW_SCORE) }
}
