import ScrollGridComponent from '@/views/deck/card-grid/scroll-grid.vue'
import { TransitionGroup } from 'vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_GRID, CARD_GRID_CONTAINER } from './selectors.js'

class CardGridBody extends Section {
  static map = CARD_GRID
}

export class ScrollGrid extends Section {
  static map = CARD_GRID_CONTAINER
  static component = ScrollGridComponent

  get body() {
    return new CardGridBody(this)
  }

  get container() {
    return this.root
  }

  get grid() {
    return this.body.root
  }

  get no_results() {
    return this.body.outer('no-results')
  }

  get sentinel() {
    return this.body.outer('sentinel')
  }

  get item() {
    return this.body.el('item')
  }

  get items() {
    return this.body.all('item')
  }

  get transition_group() {
    return this.child(TransitionGroup)
  }
}
