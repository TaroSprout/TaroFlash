import UploadLessonComponent from '@/views/audio-reader/upload-lesson-modal/index.vue'
import AppWindow from '@/components/layout-kit/app-window/index.vue'
import { Section } from '@tests/support/vtu/section'
import { UPLOAD_LESSON } from './selectors.js'

export class UploadLessonModal extends Section {
  static map = UPLOAD_LESSON
  static component = UploadLessonComponent

  get title() {
    return this.el('title')
  }

  get file() {
    return this.el('file')
  }

  get file_input() {
    return this.root.find('input[type="file"]')
  }

  get file_name() {
    return this.el('file-name')
  }

  get error() {
    return this.el('error')
  }

  get progress() {
    return this.el('progress')
  }

  get actions() {
    return this.el('actions')
  }

  get action_buttons() {
    return this.actions.findAllComponents({ name: 'UiButton' })
  }

  get script_select() {
    return this.child({ name: 'ScriptSelect' })
  }

  get progress_bar() {
    return this.child({ name: 'UiProgressBar' })
  }

  get app_window() {
    return this.child(AppWindow)
  }
}
