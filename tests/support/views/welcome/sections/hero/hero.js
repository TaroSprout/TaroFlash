import SplashComponent from '@/views/welcome/splash/index.vue'
import SplashActionsComponent from '@/views/welcome/splash/splash-actions.vue'
import SplashCopyComponent from '@/views/welcome/splash/splash-copy.vue'
import SplashNavComponent from '@/views/welcome/splash/splash-nav.vue'
import SplashPreviewComponent from '@/views/welcome/splash/splash-preview.vue'
import LoginDialogue from '@/views/welcome/login/index.vue'
import PinnedPreviewComponent from '@/components/deck/pinned-preview.vue'
import { Section } from '@tests/support/vtu/section'
import { WELCOME_HERO } from './selectors.js'

export class Hero extends Section {
  static map = WELCOME_HERO
  static component = SplashComponent

  get wave_backdrop() {
    return this.outer('wave-backdrop')
  }

  get content() {
    return this.el('content')
  }
}

export class SplashActions extends Section {
  static map = WELCOME_HERO
  static component = SplashActionsComponent
  static rootless = true

  get actions() {
    return this.el('actions')
  }

  get login_button() {
    return this.el('login')
  }

  button_with_icon(icon) {
    return this.root.find(`button[data-icon="${icon}"]`)
  }
}

export class SplashCopy extends Section {
  static map = WELCOME_HERO
  static component = SplashCopyComponent
  static rootless = true

  get copy() {
    return this.el('copy')
  }

  get heading() {
    return this.root.find('h1')
  }

  get subheading() {
    return this.root.find('p')
  }
}

export class SplashNav extends Section {
  static map = WELCOME_HERO
  static component = SplashNavComponent
  static rootless = true

  get nav() {
    return this.el('nav')
  }

  get brand() {
    return this.el('brand')
  }

  get beta() {
    return this.el('beta')
  }

  get login_dialogue() {
    return this.child(LoginDialogue)
  }
}

export class SplashPreview extends Section {
  static map = WELCOME_HERO
  static component = SplashPreviewComponent
  static rootless = true

  get preview() {
    return this.el('preview')
  }

  get pinned_preview() {
    return this.child(PinnedPreviewComponent)
  }
}
