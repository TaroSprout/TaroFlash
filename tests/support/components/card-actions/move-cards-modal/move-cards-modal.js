import MoveCardsModalComponent from '@/components/card-actions/move-cards-modal.vue'
import { Section } from '@tests/support/vtu/section'
import { CardCover } from '@tests/support/components/card/card-cover/card-cover.js'
import { DialogCard } from '@tests/support/components/layout-kit/dialog-card/dialog-card.js'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { OptionsPanel } from '@tests/support/components/ui-kit/options-panel/options-panel.js'
import { MOVE_CARDS, MOVE_CARDS_PARTS } from './selectors.js'

class MoveCardsRoot extends Section {
  static map = MOVE_CARDS
}

export class MoveCardsSkeletonRow extends Section {
  static map = MOVE_CARDS_PARTS

  get cover() {
    return this.root.findComponent({ name: 'CardIndex' })
  }

  get label() {
    return this.el('deck-list-skeleton-label')
  }
}

export class MoveCardsDeckRow extends Section {
  static map = MOVE_CARDS_PARTS

  get full_label() {
    return this.el('deck-full-label')
  }

  get radio() {
    return this.root.findComponent({ name: 'UiRadio' })
  }
}

export class MoveCardsModal extends Section {
  static map = MOVE_CARDS_PARTS
  static component = MoveCardsModalComponent

  get card() {
    return new MoveCardsRoot(this).root
  }

  get title() {
    return new DialogCardHeader(this, { rootless: true }).title
  }

  get content() {
    return new DialogCard(this, { rootless: true }).content
  }

  get dialog_card_body() {
    return this.root.findComponent({ name: 'DialogCardBody' })
  }

  get card_cover() {
    return new CardCover(this).root
  }

  get skeleton() {
    return this.el('deck-list-skeleton')
  }

  get skeleton_rows() {
    return this.each('deck-list-skeleton-row', MoveCardsSkeletonRow)
  }

  get skeleton_label() {
    return this.el('deck-list-skeleton-label')
  }

  get error() {
    return this.el('deck-list-error')
  }

  get error_message() {
    return this.el('deck-list-error-message')
  }

  get retry() {
    return this.el('retry')
  }

  get retry_button() {
    const id = this.testid('retry')

    return this.root
      .findAllComponents({ name: 'UiButton' })
      .find((button) => button.attributes('data-testid') === id)
  }

  get deck_list() {
    return this.el('deck-list')
  }

  get deck_list_panel() {
    return this.root.findComponent({ name: 'UiOptionsPanel' })
  }

  get actions() {
    return this.el('actions')
  }

  get move() {
    return this.el('move')
  }

  get deck_rows() {
    return new OptionsPanel(this, { rootless: true }).cards
  }

  deck_row(index) {
    return new MoveCardsDeckRow(() => this.deck_rows[index])
  }

  get radios() {
    return this.root.findAllComponents({ name: 'UiRadio' })
  }
}
