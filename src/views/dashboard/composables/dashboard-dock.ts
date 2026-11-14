import { computed, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDockDeclaration } from '@/components/dock/declarations'
import type { DockKey, DockMenuItem, DockSlot } from '@/components/dock/resolve'
import { useStudyModal } from '@/views/study-session/composables/study-modal'
import { totalDueCardCount } from '@/utils/deck/due'
import { useNewDeckAction } from './new-deck-action'

export type DashboardDockState = {
  due_decks: Readonly<Ref<Deck[]>>
  has_decks: Readonly<Ref<boolean>>
  editing_decks: Readonly<Ref<boolean>>
  loading: Readonly<Ref<boolean>>
  enterEditDecks: () => void
}

export function useDashboardDock(state: DashboardDockState): void {
  const { t } = useI18n()
  const study_session = useStudyModal()
  const { creating_deck, createNewDeck } = useNewDeckAction()

  const due_count = computed(() => totalDueCardCount(state.due_decks.value))

  function studyAll() {
    const deck_ids = state.due_decks.value.map((deck) => deck.id)

    study_session.start(deck_ids)
  }

  function studyKey(badge: number | undefined): DockKey {
    return {
      icon: 'book-flip-page',
      label: t('dashboard.dock.study-label'),
      palette: 'brand',
      badge,
      disabled: state.loading.value || due_count.value === 0,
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

  function mainSlot(study_badge: number | undefined): DockSlot {
    const shows_new_deck = !state.loading.value && !state.has_decks.value
    const key = shows_new_deck ? newDeckKey() : studyKey(study_badge)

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

  useDockDeclaration(() => {
    const phone: DockSlot = { kind: 'taro-phone' }
    const more = moreSlot()
    const bottom_main = mainSlot(due_count.value > 0 ? due_count.value : undefined)
    const side_main = mainSlot(due_count.value)

    return {
      bottom_dock: [phone, bottom_main, more],
      side_dock: { top: [phone], foot: [side_main, more] }
    }
  })
}
