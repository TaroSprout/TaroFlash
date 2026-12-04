import { saveReview } from '@/api/reviews'
import type { SyncDomain, SyncSent } from '@/stores/sync'
import { parseOp, type ReviewOp } from './ops'

type ReviewsDomain = SyncDomain<ReviewOp, void, ReviewOp>

async function sendRating(pending: readonly ReviewOp[]): Promise<SyncSent<ReviewOp, ReviewOp>> {
  const [op] = pending
  const { card_id, card, log, session_id } = op

  await saveReview(card_id, card, log, session_id)

  return { run: [op], reply: op }
}

export function reviewsDomain(adopt: ReviewsDomain['adopt']): ReviewsDomain {
  return {
    name: 'reviews',
    parse: parseOp,
    apply: (state) => state,
    send: sendRating,
    adopt
  }
}
