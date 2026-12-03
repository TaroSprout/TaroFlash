import DeckSkeletonComponent from '@/views/deck/skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_SKELETON } from './selectors.js'

export class DeckSkeleton extends Section {
  static map = DECK_SKELETON
  static component = DeckSkeletonComponent
}
