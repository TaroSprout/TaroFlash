import SessionSettingsComponent from '@/views/study-session/session-settings/index.vue'
import { Section } from '@tests/support/vtu/section'
import { Toggle } from '@tests/support/components/ui-kit/toggle/toggle.js'
import { ScrollRegion } from '@tests/support/components/layout-kit/scroll-region/scroll-region.js'
import {
  SESSION_SETTINGS,
  SESSION_SETTINGS_FIELD_ROW,
  SESSION_SETTINGS_OPTIONS
} from './selectors.js'

export class SessionSettingsOptions extends Section {
  static map = SESSION_SETTINGS_OPTIONS

  get options() {
    return this.all('option')
  }
}

export class SessionSettingsFieldRow extends Section {
  static map = SESSION_SETTINGS_FIELD_ROW

  get label() {
    return this.el('label')
  }

  get tooltip_trigger() {
    return this.el('label').find('.ui-tooltip-trigger')
  }
}

export class SessionSettings extends Section {
  static map = SESSION_SETTINGS
  static component = SessionSettingsComponent

  get scroller() {
    return new ScrollRegion(this, { rootless: true }).scroller
  }

  get description() {
    return this.el('description')
  }

  get rating() {
    return this.el('rating')
  }

  get preview() {
    return this.el('preview')
  }

  get order() {
    return this.el('order')
  }

  get order_controls() {
    return this.all('order-control')
  }

  option(label) {
    return new SessionSettingsOptions(this).options.find((option) => option.text() === label)
  }

  get rating_field_row() {
    return new SessionSettingsFieldRow(() => this.rating)
  }

  get rating_toggle() {
    return new Toggle(() => this.rating).root
  }

  get rating_checkbox() {
    return this.rating.find('input[type="checkbox"]')
  }

  get preview_toggle() {
    return new Toggle(() => this.preview).root
  }

  get preview_checkboxes() {
    return this.preview.findAll('input[type="checkbox"]')
  }
}
