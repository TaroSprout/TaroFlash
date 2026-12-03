import AppLauncherComponent from '@/components/taro-phone/app-launcher.vue'
import { Section } from '@tests/support/vtu/section'
import { PhoneApp } from '../app-shell/app-shell.js'
import { APP_LAUNCHER } from './selectors.js'

export class AppLauncher extends Section {
  static map = APP_LAUNCHER
  static component = AppLauncherComponent

  get apps() {
    return PhoneApp.every(this).map((app) => app.root)
  }

  app(name) {
    return this.root.findComponent({ name })
  }
}
