import LimitsSectionComponent from '@/views/deck-settings/tab-review-pacing/limits-section.vue'
import { Section } from '@tests/support/vtu/section'
import UiSpinbox from '@/components/ui-kit/spinbox/index.vue'
import { Spinbox } from '@tests/support/components/ui-kit/spinbox/spinbox.js'
import { FieldRow } from '../field-row/field-row.js'
import { LIMITS_SECTION } from './selectors.js'

export class LimitsSection extends Section {
  static map = LIMITS_SECTION
  static component = LimitsSectionComponent

  get pacing() {
    return this.el('pacing')
  }

  get max_reviews() {
    return this.el('max-reviews')
  }

  get max_reviews_spinbox() {
    return this.el('max-reviews-spinbox')
  }

  get max_reviews_input() {
    return new Spinbox(() => this.max_reviews_spinbox, { rootless: true }).input
  }

  get max_new() {
    return this.el('max-new')
  }

  get max_new_spinbox() {
    return this.el('max-new-spinbox')
  }

  get max_reviews_row() {
    return new FieldRow(this, { root: this.testid('max-reviews') })
  }

  get max_new_row() {
    return new FieldRow(this, { root: this.testid('max-new') })
  }

  get spinboxes() {
    return this.children(UiSpinbox)
  }
}
