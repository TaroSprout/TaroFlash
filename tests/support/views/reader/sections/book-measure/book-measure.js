import { DOMWrapper } from '@vue/test-utils'
import BookMeasureComponent from '@/views/reader/book-measure.vue'
import ReaderParagraphComponent from '@/views/reader/paragraph.vue'
import { Section } from '@tests/support/vtu/section'
import { ReaderWord } from '../reader-paragraph/reader-paragraph.js'
import { BOOK_MEASURE } from './selectors.js'

const WORD = '[data-word-index]'

export class BookMeasure extends Section {
  static map = BOOK_MEASURE
  static component = BookMeasureComponent

  get words_host() {
    return this.el('words')
  }

  get words() {
    return this.root
      .findAll(WORD)
      .map((_, index) => new ReaderWord(() => this.root.findAll(WORD)[index]))
  }

  get bands() {
    return this.root.findAll('[data-band-word]')
  }

  band_paragraph_of(band) {
    return new DOMWrapper(band.element.closest('[data-band-paragraph]'))
  }

  get paragraphs() {
    return this.children(ReaderParagraphComponent)
  }
}
