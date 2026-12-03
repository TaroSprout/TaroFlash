import ReaderParagraphComponent from '@/views/reader/paragraph.vue'
import { Section } from '@tests/support/vtu/section'
import { READER_PARAGRAPH, READER_WORD } from './selectors.js'

export class ReaderWord extends Section {
  static map = READER_WORD

  get reading() {
    return this.el('reading')
  }

  get reading_inset() {
    return this.reading.find('span')
  }
}

export class ReaderParagraph extends Section {
  static map = READER_PARAGRAPH
  static component = ReaderParagraphComponent

  get words() {
    return ReaderWord.every(this)
  }

  get first_reading() {
    return new ReaderWord(this, { rootless: true })
  }
}
