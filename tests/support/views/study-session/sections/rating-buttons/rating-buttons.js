import RatingButtonsComponent from '@/views/study-session/session-studying/rating-buttons/index.vue'
import SimpleRatingButtonsComponent from '@/views/study-session/session-studying/rating-buttons/simple.vue'
import AdvancedRatingButtonsComponent from '@/views/study-session/session-studying/rating-buttons/advanced.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { RATING_BUTTONS, RATING_SUCCESS_GROUP } from './selectors.js'

export class RatingSuccessGroup extends Section {
  static map = RATING_SUCCESS_GROUP

  get buttons() {
    return this.all('button')
  }
}

export class RatingButtons extends Section {
  static map = RATING_BUTTONS
  static component = RatingButtonsComponent

  static hosted(Host, options) {
    const host = mountComponent(Host, options)
    const found = host.findComponent(this.component)
    const section = new this(found)
    section.wrapper = found
    section.host = host

    return section
  }

  unmount() {
    if (this.host) return this.host.unmount()

    super.unmount()
  }

  get start() {
    return this.el('start')
  }

  get start_loading_dots() {
    return this.el('start').find('[data-src="loading-dots"]')
  }

  get group() {
    return this.el('group')
  }

  get advanced() {
    return this.el('advanced')
  }

  get advanced_container() {
    return new RatingButtons(() => this.el('advanced'))
  }

  get simple() {
    return this.el('simple')
  }

  get simple_container() {
    return new RatingButtons(() => this.el('simple'))
  }

  get again() {
    return this.el('again')
  }

  get good() {
    return this.el('good')
  }

  get success_group() {
    return this.el('success-group')
  }

  get success_buttons() {
    return new RatingSuccessGroup(() => this.el('success-group')).buttons
  }
}

export class SimpleRatingButtons extends RatingButtons {
  static component = SimpleRatingButtonsComponent
}

export class AdvancedRatingButtons extends RatingButtons {
  static component = AdvancedRatingButtonsComponent
}
