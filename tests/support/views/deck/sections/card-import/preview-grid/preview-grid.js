import PreviewGridComponent from '@/views/deck/card-import/preview-grid.vue'
import { Section } from '@tests/support/vtu/section'
import { PREVIEW_GRID, PREVIEW_GRID_ITEM } from './selectors.js'

export class PreviewGridItem extends Section {
  static map = PREVIEW_GRID_ITEM

  get card() {
    return this.child({ name: 'Card' })
  }
}

export class PreviewGrid extends Section {
  static map = PREVIEW_GRID
  static component = PreviewGridComponent

  get viewport() {
    return this.el('viewport')
  }

  get grid() {
    return this.el('grid')
  }

  get item() {
    return this.el('item')
  }

  get items() {
    return this.all('item')
  }

  get entries() {
    return this.each('item', PreviewGridItem)
  }
}
