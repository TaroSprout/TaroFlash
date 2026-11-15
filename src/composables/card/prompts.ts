import { dialogCardPlacement } from '@/components/layout-kit/dialog-card/placement'
import { useI18n } from 'vue-i18n'
import { useAlert } from '@/composables/alert'
import { useOverlay } from '@/overlay'
import { emitSfx } from '@/sfx/bus'
import MoveCardsModal from '@/components/card-actions/move-cards-modal.vue'

/**
 * Shared UI prompts for destructive card actions — the confirm-delete alert
 * and the move-cards modal — so every card-action call site (deck editor,
 * study session) opens identical dialogs with the same copy and sfx. Callers
 * own where the card set comes from and what happens after; this only owns the
 * prompt.
 */
export function useCardPrompts() {
  const { t } = useI18n()
  const alert = useAlert()
  const { open } = useOverlay()

  /** Show the delete-N-cards confirm alert. Resolves to the user's choice. */
  function confirmDelete(count: number) {
    const { response } = alert.warn({
      title: t('alert.delete-card.title', { count }),
      message: t('alert.delete-card.message', { count }),
      confirmLabel: t('alert.delete-card.confirm'),
      confirmAudio: 'card.delete'
    })
    return response
  }

  /**
   * Open the move-cards modal for `cards`, paired with the open / close sfx.
   * `move` runs the actual mutation once a deck is picked — the modal shows
   * its own loading state while it awaits and stays open if it throws.
   * Resolves to the chosen destination deck, or `undefined` if dismissed.
   * `current_deck_id` is omitted for a selection spanning several decks — the
   * modal then disables no deck, since there's no single "current" one.
   */
  function openMoveModal(
    cards: Card[],
    count: number,
    current_deck_id: number | undefined,
    move: (deck_id: number) => Promise<void>
  ) {
    emitSfx('dialog.open')

    const placement = dialogCardPlacement('md')

    const { result } = open<{ deck_id: number } | undefined>(MoveCardsModal, {
      placement,
      props: { cards, count, current_deck_id, move }
    })

    return result
  }

  return { confirmDelete, openMoveModal }
}
