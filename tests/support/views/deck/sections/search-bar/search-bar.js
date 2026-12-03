import SearchBarComponent from '@/views/deck/search-bar.vue'
import { Section } from '@tests/support/vtu/section'
import { SEARCH_BAR } from './selectors.js'

export class SearchBar extends Section {
  static map = SEARCH_BAR
  static component = SearchBarComponent

  get field() {
    return this.el('field')
  }

  get input() {
    return this.el('input')
  }

  get button() {
    return this.el('button')
  }
}
