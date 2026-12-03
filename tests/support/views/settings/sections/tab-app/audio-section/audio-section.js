import AudioSectionComponent from '@/views/settings/tab-app/audio-section.vue'
import UiSlider from '@/components/ui-kit/slider.vue'
import UiToggle from '@/components/ui-kit/toggle.vue'
import { Section } from '@tests/support/vtu/section'
import { AUDIO_SECTION } from './selectors.js'

export class AudioSection extends Section {
  static map = AUDIO_SECTION
  static component = AudioSectionComponent

  get audio() {
    return this.el('audio')
  }

  get mute_all() {
    return this.el('mute-all')
  }

  get mute_all_label() {
    return this.el('mute-all-label')
  }

  get mute_toggle() {
    return this.child(UiToggle)
  }

  get sliders() {
    return this.children(UiSlider)
  }
}
