import PalettePageComponent from '@/views/admin/color-page/palette-page.vue'
import { Section } from '@tests/support/vtu/section'
import { PALETTE_PAGE } from './selectors.js'

export class PaletteSwatch extends Section {
  static map = PALETTE_PAGE
  static rootless = true

  get name() {
    return this.el('swatch-name')
  }
}

export class PaletteFamily extends Section {
  static map = PALETTE_PAGE
  static rootless = true

  get heading() {
    return this.el('family-heading')
  }

  get swatches() {
    return this.all('swatch')
  }

  get add_shade() {
    return this.el('add-shade')
  }
}

export class PalettePage extends Section {
  static map = PALETTE_PAGE
  static component = PalettePageComponent

  get families() {
    return this.each('family', PaletteFamily)
  }

  get swatches() {
    return this.each('swatch', PaletteSwatch)
  }
}
