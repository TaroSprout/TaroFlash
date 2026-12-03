import ButtonSweepComponent from '@/components/ui-kit/button/sweep.vue'
import { Section } from '@tests/support/vtu/section'
import { BUTTON_SWEEP } from './selectors.js'

export class ButtonSweep extends Section {
  static map = BUTTON_SWEEP
  static component = ButtonSweepComponent

  get loading_icon() {
    return this.root.find('[src="loading-dots"]')
  }
}
