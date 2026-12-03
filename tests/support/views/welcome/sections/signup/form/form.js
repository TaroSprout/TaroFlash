import SignupFormComponent from '@/views/welcome/signup/form.vue'
import UiInput from '@/components/ui-kit/input.vue'
import { Section } from '@tests/support/vtu/section'
import { EMAIL_AUTH, SIGNUP, SOCIAL_AUTH } from '../selectors.js'

export class SocialAuth extends Section {
  static map = SOCIAL_AUTH
}

export class EmailAuth extends Section {
  static map = EMAIL_AUTH

  get inputs() {
    return this.root.findAll('input')
  }
}

export class SignupForm extends Section {
  static map = SIGNUP
  static component = SignupFormComponent

  get form_wrapper() {
    return this.el('form')
  }

  get social_auth() {
    return new SocialAuth(this)
  }

  get email_auth() {
    return new EmailAuth(this)
  }

  get email_auth_form() {
    return this.root.find(`form[data-testid="${EMAIL_AUTH.block}"]`)
  }

  get hidden_submit() {
    return this.root.find('button[type="submit"]')
  }

  get inputs() {
    return this.children(UiInput)
  }
}
