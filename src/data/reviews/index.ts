import { resetDeckReviewsWrite } from './reset'
import { rateCardWrite } from './writes'

export { reviews } from './table'
export type { RateCardInput } from './writes'

export const reviewWrites = {
  rateCard: rateCardWrite,
  resetDeckReviews: resetDeckReviewsWrite
}
