import UiTextarea from '@/components/ui-kit/textarea.vue'
import { Section } from '@tests/support/vtu/section'
import { TEXTAREA, TEXTAREA_CHAR_COUNT, TEXTAREA_CONTAINER } from './selectors.js'

export class TextareaBox extends Section {
  static map = TEXTAREA
}

export class TextareaCharCount extends Section {
  static map = TEXTAREA_CHAR_COUNT
}

export class Textarea extends Section {
  static map = TEXTAREA_CONTAINER
  static component = UiTextarea

  get box() {
    return new TextareaBox(this)
  }

  get char_count() {
    return new TextareaCharCount(this)
  }

  get counter() {
    return this.char_count.root
  }

  get label() {
    return this.root.find('span')
  }

  get spans() {
    return this.root.findAll('span')
  }

  get field() {
    return this.root.find('textarea')
  }
}
