import { saveReview } from '@/api/reviews'
import type { SyncDomain, SyncSent } from '@/stores/sync'
import { parseOp, type ReviewOp } from './ops'

type ReviewsDomain = SyncDomain<ReviewOp, void, void>

async function sendRating(pending: readonly ReviewOp[]): Promise<SyncSent<ReviewOp, void>> {
  const [op] = pending
  const { card_id, card, log, session_id } = op

  await saveReview(card_id, card, log, session_id)

  return { run: [op], reply: undefined }
}

export function reviewsDomain(): ReviewsDomain {
  return {
    name: 'reviews',
    parse: parseOp,
    apply: (state) => state,
    send: sendRating,
    adopt: () => {}
  }
}
