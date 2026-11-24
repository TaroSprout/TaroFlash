import type { EventOf, RewardEvent } from '@shared/rewards/internal/registry/events.ts'
import { firstPer } from './first-per.ts'

export const AGAIN_RATING = 1

export function isPass({ payload }: EventOf<'card.rated'>): boolean {
  return payload.rating !== AGAIN_RATING
}

function byCard({ payload }: EventOf<'card.rated'>): string {
  return payload.card_id
}

export function firstPasses(chronological: readonly RewardEvent[]): EventOf<'card.rated'>[] {
  return firstPer(chronological, 'card.rated', byCard, isPass)
}
