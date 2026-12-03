import PreviewListComponent from '@/views/deck/card-import/preview-list.vue'
import { Section } from '@tests/support/vtu/section'
import { PREVIEW_LIST, PREVIEW_LIST_ROW } from './selectors.js'

export class PreviewListRow extends Section {
  static map = PREVIEW_LIST_ROW

  get cards() {
    return this.children({ name: 'Card' })
  }
}

export class PreviewList extends Section {
  static map = PREVIEW_LIST
  static component = PreviewListComponent

  get viewport() {
    return this.el('viewport')
  }

  get rows() {
    return this.all('row')
  }

  get entries() {
    return this.each('row', PreviewListRow)
  }
}
