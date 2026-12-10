import { useMutation, useQueryCache } from '@pinia/colada'
import { saveReview } from '../db'

export type { SaveReviewVars } from '../db'

// A missed invalidation fails silently — nothing errors, the data just goes stale.
export function useSaveReviewMutation() {
  return useMutation({
    mutation: saveReview
  })
}

/**
 * Refreshes every reviewed deck's own data plus the dashboard's due counts.
 * Fired once when a study session reaches its summary, not per review, so a
 * session of any length still costs one deck-list refetch rather than one per
 * rating — and takes every reviewed deck at once so that single refetch fires
 * only once per session rather than once per deck.
 */
export function useFlushDeckReviews() {
  const queryCache = useQueryCache()
  return (deck_ids: number[]) => {
    for (const deck_id of deck_ids) {
      queryCache.invalidateQueries({ key: ['deck', deck_id] })
      queryCache.invalidateQueries({ key: ['cards', deck_id] })
    }

    // exact: true keeps this off the deck *count*, which no review can ever change.
    queryCache.invalidateQueries({ key: ['decks'], exact: true })
  }
}
