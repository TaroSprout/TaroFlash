import { MEDIUM_CARD } from '@/game/components/card-size'
import type { CoverColor } from '@/game/components/flashcard-cover/colors'
import FlashcardCover from '@/game/components/flashcard-cover/index.vue'
import type { Session } from '@/game/session/machine'
import { currentCard, type Round } from '@/game/session/round'
import type { Journey, Placement, StageObject, TableSpace } from '@/game/stage'
import { cornerOf } from './corner-spots'
import { FLY_OFF } from './study-moves'

export type CoveredCard = Card & { cover: CoverColor }

type PileSpot = number | 'above'

const PILE_TOP = -10

const FAN = [
  { dx: 0, dy: 0, tilt: 0.8 },
  { dx: 1.5, dy: 2, tilt: -1.2 },
  { dx: 3, dy: 4, tilt: 1.6 }
]

export const PILE_SIZE = FAN.length

export function pileCovers(
  { round }: Session,
  cards: readonly CoveredCard[],
  space: TableSpace
): StageObject[] {
  const { x } = cornerOf(space)

  return cards.flatMap((card) => {
    const spot = pileSpotOf(round, card.id)

    return spot === null ? [] : [coverOf(card, spot, x)]
  })
}

export function pileRight(space: TableSpace): number {
  const { x } = cornerOf(space)

  return x + MEDIUM_CARD.width / 2 + FAN[PILE_SIZE - 1].dx
}

export function pilePlacement(slot: number, x: number): Placement {
  const { dx, dy, tilt } = FAN[slot]

  return { x: x + dx, y: PILE_TOP + dy, tilt, scale: 1, depth: PILE_SIZE - slot }
}

function pileSpotOf(round: Round, card_id: string): PileSpot | null {
  if (currentCard(round)?.card_id === card_id) return 'above'

  const newest_first = [...round.history].reverse()
  const slot = newest_first.findIndex((event) => event.card_id === card_id)

  return slot >= 0 && slot < PILE_SIZE ? slot : null
}

function coverOf({ id, cover }: CoveredCard, spot: PileSpot, x: number): StageObject {
  return {
    id: `cover-${id}`,
    component: FlashcardCover,
    props: { color: cover },
    placement: placementAt(spot, x),
    journey: journeyTo(spot)
  }
}

function placementAt(spot: PileSpot, x: number): Placement {
  if (spot === 'above') {
    return { x, y: -MEDIUM_CARD.height, tilt: FAN[0].tilt, scale: 1, depth: PILE_SIZE }
  }

  return pilePlacement(spot, x)
}

function journeyTo(spot: PileSpot): Journey {
  const to = spot === 'above' ? spot : `pile-${spot}`

  return { to, duration: FLY_OFF.duration, ease: 'out' }
}
