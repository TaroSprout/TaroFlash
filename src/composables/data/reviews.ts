import type { RateCardInput } from '@/data/reviews'
import { useWrites } from './write-hook'

export function useReviewWrites() {
  const write = useWrites()

  return {
    rateCard: (rating: RateCardInput) => write('rateCard', rating),
    resetDeckReviews: (deck_id: string) => write('resetDeckReviews', { deck_id })
  }
}
