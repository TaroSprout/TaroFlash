import DestinationNoteComponent from '@/views/deck/card-import/destination-note.vue'
import { Section } from '@tests/support/vtu/section'
import { DESTINATION_NOTE } from './selectors.js'

export class DestinationNote extends Section {
  static map = DESTINATION_NOTE
  static component = DestinationNoteComponent
}
