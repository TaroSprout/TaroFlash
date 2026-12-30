import DealerBubbleComponent from '@/game/components/dealer-bubble/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DEALER_BUBBLE } from './selectors.js'

export class DealerBubble extends Section {
  static map = DEALER_BUBBLE
  static component = DealerBubbleComponent

  get tail() {
    return this.el('tail')
  }

  get body() {
    return this.el('body')
  }

  get thoughts() {
    return this.all('thought')
  }

  get phrases() {
    return this.all('phrase')
  }
}
