import DeckHeroComponent from '@/views/deck/deck-hero/index.vue'
import ActionsComponent from '@/views/deck/deck-hero/actions.vue'
import { Section } from '@tests/support/vtu/section'
import { DeckHeroDetails } from './details/details.js'
import { DECK_HERO } from './selectors.js'

export class DeckHero extends Section {
  static map = DECK_HERO
  static component = DeckHeroComponent

  get details_wrap() {
    return this.el('details-wrap')
  }

  get details_group() {
    return new DeckHero(() => this.details_wrap, { rootless: true })
  }

  get actions_wrap() {
    return this.el('actions-wrap')
  }

  get details() {
    return this.el('details')
  }

  get description() {
    return new DeckHeroDetails(this).description
  }

  get actions() {
    return this.child(ActionsComponent)
  }
}
