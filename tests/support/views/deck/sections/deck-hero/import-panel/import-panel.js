import ImportPanelComponent from '@/views/deck/deck-hero/import-panel.vue'
import SourcePanelComponent from '@/views/deck/card-import/source-panel.vue'
import DestinationNoteComponent from '@/views/deck/card-import/destination-note.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_HERO_IMPORT_PANEL } from './selectors.js'

export class DeckHeroImportPanel extends Section {
  static map = DECK_HERO_IMPORT_PANEL
  static component = ImportPanelComponent

  get import_panel() {
    return this.el('import-panel')
  }

  get import_layout() {
    return this.el('import-layout')
  }

  get import_actions() {
    return this.el('import-actions')
  }

  get actions_row() {
    return new DeckHeroImportPanel(() => this.import_actions)
  }

  get import_button() {
    return this.el('import-button')
  }

  get import_close() {
    return this.el('import-close')
  }

  get source_panel() {
    return this.child(SourcePanelComponent)
  }

  get destination_note() {
    return this.child(DestinationNoteComponent)
  }
}
