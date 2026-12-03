import UiPrompt from '@/components/ui-kit/prompt.vue'
import { Section } from '@tests/support/vtu/section'
import { PROMPT } from './selectors.js'

export class Prompt extends Section {
  static map = PROMPT
  static component = UiPrompt

  get body() {
    return this.el('body')
  }

  get message() {
    return this.body.find('p')
  }

  get input() {
    return this.el('input').find('input')
  }

  get cancel() {
    return this.el('cancel')
  }

  get confirm() {
    return this.el('confirm')
  }
}
