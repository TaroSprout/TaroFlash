import ReaderComponent from '@/views/reader/index.vue'
import BookMeasureComponent from '@/views/reader/book-measure.vue'
import ReaderDockComponent from '@/views/reader/dock.vue'
import PageStripComponent from '@/views/reader/page-strip.vue'
import ReaderPageComponent from '@/views/reader/page.vue'
import ReaderSettingsComponent from '@/views/reader/reader-settings.vue'
import ReaderSkeletonComponent from '@/views/reader/skeleton.vue'
import TermSheetComponent from '@/views/reader/term-popover/term-sheet.vue'
import TranslationBandComponent from '@/views/reader/translation-band.vue'
import { View } from '@tests/support/vtu/view'
import { READER } from './selectors.js'

export class ReaderView extends View {
  static map = READER
  static component = ReaderComponent

  get viewport() {
    return this.el('viewport')
  }

  get viewport_contents() {
    return this.viewport.findAll(':scope > *')
  }

  get surface() {
    return this.el('surface')
  }

  get primary_page() {
    return this.el('primary-page')
  }

  get dock() {
    return this.el('dock')
  }

  get controls() {
    return this.el('controls')
  }

  get audio() {
    return this.el('audio')
  }

  get reader_dock() {
    return this.child(ReaderDockComponent)
  }

  get skeleton() {
    return this.child(ReaderSkeletonComponent)
  }

  get page_strip() {
    return this.child(PageStripComponent)
  }

  get book_measure() {
    return this.child(BookMeasureComponent)
  }

  get term_sheet() {
    return this.child(TermSheetComponent)
  }

  get reader_settings() {
    return this.child(ReaderSettingsComponent)
  }

  get pages() {
    return this.children(ReaderPageComponent)
  }

  get translation_bands() {
    return this.children(TranslationBandComponent)
  }
}
