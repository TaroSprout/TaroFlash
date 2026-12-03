import CardGridSkeletonComponent from '@/views/deck/card-grid/skeleton.vue'
import CardComponent from '@/components/card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_GRID_SKELETON } from './selectors.js'

export class CardGridSkeleton extends Section {
  static map = CARD_GRID_SKELETON
  static component = CardGridSkeletonComponent

  get grid() {
    return this.el('grid')
  }

  get items() {
    return this.all('item')
  }

  get cards() {
    return this.children(CardComponent)
  }
}
