import Welcome from '@/views/welcome/index.vue'
import { View } from '@tests/support/vtu/view'
import { WELCOME } from './selectors.js'

export class WelcomeView extends View {
  static map = WELCOME
  static component = Welcome

  get content() {
    return this.el('content')
  }
}
