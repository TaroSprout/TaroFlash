import SchedulingSectionComponent from '@/views/deck-settings/tab-review-pacing/scheduling-section.vue'
import { Section } from '@tests/support/vtu/section'
import { FieldRow } from '../field-row/field-row.js'
import { SCHEDULING_SECTION } from './selectors.js'

export class SchedulingSection extends Section {
  static map = SCHEDULING_SECTION
  static component = SchedulingSectionComponent

  get retention() {
    return this.el('retention')
  }

  get max_interval() {
    return this.el('max-interval')
  }

  get leech_threshold() {
    return this.el('leech-threshold')
  }

  get learning_steps() {
    return this.el('learning-steps')
  }

  get relearning_steps() {
    return this.el('relearning-steps')
  }

  get max_interval_row() {
    return new FieldRow(this, { root: this.testid('max-interval') })
  }

  get leech_threshold_row() {
    return new FieldRow(this, { root: this.testid('leech-threshold') })
  }
}
