import type { Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  useDockDeclaration,
  type DockKey,
  type DockMenuItem,
  type DockSlot
} from '@/composables/dock'
import { openModal } from '@/overlay'
import { useNewDeckAction } from './new-deck-action'

export type DashboardDockState = {
  study_decks: Readonly<Ref<Deck[]>>
  has_decks: Readonly<Ref<boolean>>
  editing_decks: Readonly<Ref<boolean>>
  loading: Readonly<Ref<boolean>>
  enterEditDecks: () => void
}

export function useDashboardDock(state: DashboardDockState): void {
  const { t } = useI18n()
  const { creating_deck, createNewDeck } = useNewDeckAction()

  useDockDeclaration(() => {
    const phone: DockSlot = { kind: 'taro-phone' }
    const more = moreSlot()
    const main = mainSlot()

    return {
      bottom_dock: [phone, main, more],
      side_dock: { top: [], foot: [main, more] }
    }
  })

  function studyAll() {
    const deck_ids = state.study_decks.value.map((deck) => deck.id)

    openModal('study-session', { deck_ids })
  }

  function studyKey(): DockKey {
    return {
      icon: 'book-flip-page',
      label: t('dashboard.dock.study-label'),
      palette: 'brand',
      disabled: state.loading.value || state.study_decks.value.length === 0,
      loading: state.loading.value,
      onPress: studyAll
    }
  }

  function newDeckKey(): DockKey {
    return {
      icon: 'card-add',
      label: t('dashboard.dock.new-deck-label'),
      palette: 'brand',
      disabled: creating_deck.value,
      onPress: createNewDeck
    }
  }

  function mainSlot(): DockSlot {
    const shows_new_deck = !state.loading.value && !state.has_decks.value
    const key = shows_new_deck ? newDeckKey() : studyKey()

    return { kind: 'key', main: true, key }
  }

  function moreSlot(): DockSlot {
    const new_deck: DockMenuItem = {
      icon: 'card-add',
      label: t('dashboard.dock.new-deck-label'),
      disabled: creating_deck.value || state.editing_decks.value,
      onPick: createNewDeck
    }
    const edit_decks: DockMenuItem = {
      icon: 'pencil',
      label: t('dashboard.dock.edit-decks-label'),
      disabled: !state.has_decks.value,
      onPick: state.enterEditDecks
    }

    return { kind: 'more', items: [new_deck, edit_decks] }
  }
}
