import AppShellComponent from '@/components/taro-phone/app-shell.vue'
import { Section } from '@tests/support/vtu/section'
import { Burst } from '@tests/support/components/ui-kit/burst/burst.js'
import { APP_SHELL, PHONE_APP } from './selectors.js'

export class PhoneApp extends Section {
  static map = PHONE_APP
}

export class AppShell extends Section {
  static map = APP_SHELL
  static component = AppShellComponent

  get title() {
    return this.el('title')
  }

  get button() {
    return new PhoneApp(this).root
  }

  get burst() {
    return new Burst(this).root
  }
}
