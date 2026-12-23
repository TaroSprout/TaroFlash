import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { openModal } from '@/overlay'
import type { DropdownOption } from '@/components/ui-kit/dropdown-button/index.vue'
import { useDeleteDeck } from './delete-deck'

export type DeckOptionsMenu = ReturnType<typeof useDeckOptionsMenu>

type DeckOptionsMenuConfig = {
  /** Enter the dashboard's rearrange (editing) mode, owned by the dashboard
   *  view — the grid only forwards it up, never touches that state itself. */
  onRearrange: () => void
}

/**
 * Per-deck options (settings / rearrange / delete) shared by the deck
 * card's gear dropdown and the mobile long-press popover so the two entry points
 * never drift. Options are deck-agnostic; the acting deck is passed to
 * `onSelect`, which lets a single popover instance serve every card.
 */
export function useDeckOptionsMenu({ onRearrange }: DeckOptionsMenuConfig) {
  const { t } = useI18n()
  const { deleteDeck } = useDeleteDeck()

  const options = computed<DropdownOption[]>(() => [
    { label: t('dashboard.deck-options.settings'), value: 'settings', icon: 'build' },
    { label: t('dashboard.deck-options.rearrange'), value: 'rearrange', icon: 'rearrange' },
    { label: t('dashboard.deck-options.delete'), value: 'delete', icon: 'delete' }
  ])

  /** Dispatch a chosen option against `deck`. */
  function onSelect(option: DropdownOption, deck: Deck) {
    if (option.value === 'settings') openModal('deck-settings', { deck })
    else if (option.value === 'rearrange') onRearrange()
    else if (option.value === 'delete') deleteDeck(deck)
  }

  return { options, onSelect }
}
