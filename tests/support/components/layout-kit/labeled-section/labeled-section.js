import LabeledSectionComponent from '@/components/layout-kit/labeled-section.vue'
import { Section } from '@tests/support/vtu/section'
import { LABELED_SECTION } from './selectors.js'

export class LabeledSection extends Section {
  static map = LABELED_SECTION
  static component = LabeledSectionComponent

  get heading() {
    return this.el('heading')
  }

  get label_row() {
    return this.el('label-row')
  }

  get label() {
    return this.el('label')
  }

  get actions() {
    return this.el('actions')
  }

  get description() {
    return this.el('description')
  }

  get content() {
    return this.el('content')
  }
}
