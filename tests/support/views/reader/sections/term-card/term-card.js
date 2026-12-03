import TermCardComponent from '@/views/reader/term-popover/term-card.vue'
import AddCardControlComponent from '@/views/reader/term-popover/add-card-control.vue'
import AddCardPanelComponent from '@/views/reader/term-popover/add-card-panel.vue'
import UiTag from '@/components/ui-kit/tag.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { TERM_CARD } from './selectors.js'

export class TermCard extends Section {
  static map = TERM_CARD
  static component = TermCardComponent

  get face() {
    return this.el('face')
  }

  get reading() {
    return this.el('reading')
  }

  get header() {
    return this.el('header')
  }

  get loading() {
    return this.el('loading')
  }

  get skeleton_reading() {
    return this.el('skeleton-reading')
  }

  get skeleton_line_1() {
    return this.el('skeleton-line-1')
  }

  get skeleton_line_2() {
    return this.el('skeleton-line-2')
  }

  get skeleton_line_3() {
    return this.el('skeleton-line-3')
  }

  get error() {
    return this.el('error')
  }

  get translation() {
    return this.el('translation')
  }

  get description() {
    return this.el('description')
  }

  get controls() {
    return this.el('controls')
  }

  get back() {
    return this.el('back')
  }

  get play_from_here() {
    return this.el('play-from-here')
  }

  get buttons() {
    return this.children(UiButton)
  }

  get add_card_control() {
    return this.child(AddCardControlComponent)
  }

  get add_card_panel() {
    return this.child(AddCardPanelComponent)
  }

  get tag() {
    return this.child(UiTag)
  }
}
