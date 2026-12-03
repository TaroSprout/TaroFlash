import DeckGridSkeletonComponent from '@/views/dashboard/deck-grid/skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_GRID_SKELETON } from './selectors.js'

export class DeckGridSkeleton extends Section {
  static map = DECK_GRID_SKELETON
  static component = DeckGridSkeletonComponent

  get cards() {
    return this.children({ name: 'Card' })
  }
}
