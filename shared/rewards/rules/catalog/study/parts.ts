import { firstPer, type EventOf, type RewardEvent } from '@shared/rewards/events/index.ts'
import { id, key, type Id, type Key } from '@shared/rewards/keys/index.ts'

type InSession = { session_id: Id<'session'> }

const AGAIN_RATING = 1

export function isPass({ payload }: EventOf<'card.rated'>): boolean {
  return payload.rating !== AGAIN_RATING
}

function byCard({ payload }: EventOf<'card.rated'>): string {
  return payload.card_id
}

export function firstPasses(chronological: readonly RewardEvent[]): EventOf<'card.rated'>[] {
  return firstPer(chronological, 'card.rated', byCard, isPass)
}

export function sessionBucket({ session_id }: InSession): Key<'session'> {
  return key('session', { session: session_id })
}

export function studyBucket(session_id: string): Key<'session'> {
  const session = id('session', session_id)

  return key('session', { session })
}
