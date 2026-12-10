import { useMutation, useQueryCache } from '@pinia/colada'
import { saveReview } from '../db'

export type { SaveReviewVars } from '../db'

// A missed invalidation fails silently — nothing errors, the data just goes stale.
export function useSaveReviewMutation() {
  return useMutation({
    mutation: saveReview
  })
}

export function useFlushDeckReviews() {
  const queryCache = useQueryCache()
  return (deck_ids: number[]) => {
    for (const deck_id of deck_ids) {
      queryCache.invalidateQueries({ key: ['deck', deck_id] })
      queryCache.invalidateQueries({ key: ['cards', deck_id] })
    }
  }
}
