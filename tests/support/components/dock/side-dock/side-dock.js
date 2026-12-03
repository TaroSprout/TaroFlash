import SideDockComponent from '@/components/dock/side-dock.vue'
import { Section } from '@tests/support/vtu/section'
import { SIDE_DOCK } from './selectors.js'

export class SideDock extends Section {
  static map = SIDE_DOCK
  static component = SideDockComponent

  get rail() {
    return this.el('rail')
  }

  get head() {
    return this.el('head')
  }

  get phone() {
    return this.el('phone')
  }

  get top_pill() {
    return this.el('top-pill')
  }

  get top() {
    return this.el('top')
  }

  get back_key() {
    return this.el('back-key')
  }

  get foot_pill() {
    return this.el('foot-pill')
  }

  get foot() {
    return this.el('foot')
  }

  get slots() {
    return this.all('slot')
  }
}
