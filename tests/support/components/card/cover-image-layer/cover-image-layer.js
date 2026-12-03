import CoverImageLayerComponent from '@/components/card/cover-image-layer.vue'
import FaceOverlayComponent from '@/components/card/face-overlay.vue'
import ImageDropzoneComponent from '@/components/card/image-dropzone.vue'
import { Section } from '@tests/support/vtu/section'
import { COVER_IMAGE_LAYER } from './selectors.js'

export class CoverImageLayer extends Section {
  static map = COVER_IMAGE_LAYER
  static component = CoverImageLayerComponent

  get add() {
    return this.el('add')
  }

  get replace() {
    return this.el('replace')
  }

  get remove() {
    return this.el('remove')
  }

  get file_input() {
    return this.root.find('input[type="file"]')
  }

  get overlay() {
    return this.child(FaceOverlayComponent)
  }

  get dropzone() {
    return this.child(ImageDropzoneComponent)
  }

  slotted(testid) {
    return this.root.find(`[data-testid="${testid}"]`)
  }
}
