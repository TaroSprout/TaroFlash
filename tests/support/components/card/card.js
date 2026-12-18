import CardComponent from '@/components/card/index.vue'
import CardCoverComponent from '@/components/card/card-cover.vue'
import CardFaceComponent from '@/components/card/card-face.vue'
import CoverImageLayerComponent from '@/components/card/cover-image-layer.vue'
import FaceImageLayerComponent from '@/components/card/face-image-layer.vue'
import ImageDropzoneComponent from '@/components/card/image-dropzone.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD } from './selectors.js'

export class Card extends Section {
  static map = CARD
  static component = CardComponent

  get editor() {
    return this.el('editor')
  }

  get shimmer() {
    return this.root.find('.card-shimmer')
  }

  get cover() {
    return this.child(CardCoverComponent)
  }

  get face() {
    return this.child(CardFaceComponent)
  }

  get cover_image_layer() {
    return this.child(CoverImageLayerComponent)
  }

  get face_image_layer() {
    return this.child(FaceImageLayerComponent)
  }

  get image_dropzone() {
    return this.child(ImageDropzoneComponent)
  }
}
