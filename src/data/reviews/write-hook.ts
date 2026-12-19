import { useWrites } from '../write-hook'
import type { RateCardInput } from './writes'

export function useReviewWrites() {
  const write = useWrites()

  return {
    rateCard: (rating: RateCardInput) => write('rateCard', rating),
    resetDeckReviews: (deck_id: string) => write('resetDeckReviews', { deck_id })
  }
}
