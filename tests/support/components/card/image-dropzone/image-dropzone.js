import ImageDropzoneComponent from '@/components/card/image-dropzone.vue'
import { Section } from '@tests/support/vtu/section'
import { IMAGE_DROPZONE } from './selectors.js'

export class ImageDropzone extends Section {
  static map = IMAGE_DROPZONE
  static component = ImageDropzoneComponent

  get image() {
    return this.el('image')
  }

  get remove() {
    return this.el('remove')
  }

  get replace() {
    return this.el('replace')
  }

  slotted(testid) {
    return this.root.find(`[data-testid="${testid}"]`)
  }
}
