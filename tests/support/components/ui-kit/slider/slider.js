import UiSlider from '@/components/ui-kit/slider.vue'
import { Section } from '@tests/support/vtu/section'
import { SLIDER } from './selectors.js'

export class Slider extends Section {
  static map = SLIDER
  static component = UiSlider

  get fill() {
    return this.el('fill')
  }

  get handle() {
    return this.el('handle')
  }

  get ticks() {
    return this.all('tick')
  }

  get content() {
    return this.el('content')
  }

  get label() {
    return this.el('label')
  }

  get value() {
    return this.el('value')
  }

  get content_fill() {
    return this.el('content-fill')
  }
}
