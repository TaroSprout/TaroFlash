import WelcomeFooterComponent from '@/views/welcome/welcome-footer.vue'
import { Section } from '@tests/support/vtu/section'
import { WELCOME_FOOTER } from './selectors.js'

export class WelcomeFooter extends Section {
  static map = WELCOME_FOOTER
  static component = WelcomeFooterComponent

  get privacy_link() {
    return this.root.find('a[href="/privacy"]')
  }

  get terms_link() {
    return this.root.find('a[href="/terms"]')
  }
}
