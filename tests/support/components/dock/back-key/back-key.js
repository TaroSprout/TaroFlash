import BackKeyComponent from '@/components/dock/back-key.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { BACK_KEY } from './selectors.js'

export class BackKey extends Section {
  static map = BACK_KEY
  static component = BackKeyComponent

  get button() {
    return new Button(this)
  }
}
