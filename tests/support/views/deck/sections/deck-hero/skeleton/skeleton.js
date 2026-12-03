import DeckHeroSkeletonComponent from '@/views/deck/deck-hero/skeleton.vue'
import CardComponent from '@/components/card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_HERO_SKELETON } from './selectors.js'

export class DeckHeroSkeleton extends Section {
  static map = DECK_HERO_SKELETON
  static component = DeckHeroSkeletonComponent

  get details() {
    return this.el('details')
  }

  get detail_bars() {
    return this.details.findAll('div')
  }

  get card() {
    return this.child(CardComponent)
  }
}
