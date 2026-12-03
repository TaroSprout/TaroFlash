import SignupDialogComponent from '@/views/welcome/signup/index.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { SIGNUP, SIGNUP_CONTAINER } from './selectors.js'

export class SignupContainer extends Section {
  static map = SIGNUP_CONTAINER
}

export class SignupDialog extends Section {
  static map = SIGNUP
  static component = SignupDialogComponent

  get container() {
    return new SignupContainer(this)
  }

  get body() {
    return this.el('body')
  }

  get actions() {
    return this.el('actions')
  }

  get buttons() {
    return this.children(UiButton)
  }
}
