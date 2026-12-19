import { resetDeckReviewsWrite } from './reset'
import { rateCardWrite } from './writes'

export { reviews } from './table'
export type { RateCardInput } from './writes'
export { useReviewWrites } from './write-hook'

export const reviewWrites = {
  rateCard: rateCardWrite,
  resetDeckReviews: resetDeckReviewsWrite
}
