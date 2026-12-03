import FaceImageLayerComponent from '@/components/card/face-image-layer.vue'
import FaceOverlayComponent from '@/components/card/face-overlay.vue'
import ImageDropzoneComponent from '@/components/card/image-dropzone.vue'
import { Section } from '@tests/support/vtu/section'
import { FACE_IMAGE_LAYER } from './selectors.js'

export class FaceImageLayer extends Section {
  static map = FACE_IMAGE_LAYER
  static component = FaceImageLayerComponent

  get loading() {
    return this.el('loading')
  }

  get add() {
    return this.el('add')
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
}
