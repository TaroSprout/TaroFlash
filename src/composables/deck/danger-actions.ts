import { type InjectionKey, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAlert } from '@/composables/alert'
import { useNoticeStore } from '@/stores/notice-store'
import type { DeckEditor } from '@/composables/deck/editor'

export type DeckDangerActions = {
  onDelete: () => Promise<void>
  onResetReviews: () => Promise<void>
  deleting: Ref<boolean>
  resetting_reviews: Ref<boolean>
}

export const deckDangerActionsKey = Symbol('deckDangerActions') as InjectionKey<DeckDangerActions>

/**
 * Destructive deck actions (delete deck, reset reviews) wrapped with
 * confirm-alert + notice feedback. Owns the post-delete navigation, deferred
 * until the success notice auto-dismisses (returns to dashboard when the
 * user is on the deleted deck's page).
 *
 * Created once at the modal root and provided via `deckDangerActionsKey`
 * so any tab — the dedicated danger-zone tab or the tablet index — can
 * call the same handlers without re-wiring emit chains.
 */
export function useDeckDangerActions(
  editor: DeckEditor,
  deck: Deck,
  close: (response?: boolean) => void
): DeckDangerActions {
  const alert = useAlert()
  const notice = useNoticeStore()
  const router = useRouter()
  const route = useRoute()

  async function onResetReviews() {
    const confirmed = await alert.warn({
      title: 'alert.reset-reviews.title',
      message: 'alert.reset-reviews.message',
      confirmLabel: 'alert.reset-reviews.confirm'
    }).response

    if (!confirmed) return

    const ok = await editor.resetReviews()

    if (!ok) {
      notice.error('toast.error.reset-reviews-failed', { variant: 'panel' })
      return
    }

    notice.success('toast.success.reset-reviews', { variant: 'panel' })
  }

  async function onDelete() {
    const confirmed = await alert.warn({
      title: 'alert.delete-deck.title',
      message: 'alert.delete-deck.message',
      confirmLabel: 'alert.delete-deck.confirm',
      confirmAudio: 'card.delete'
    }).response

    if (!confirmed) return

    const ok = await editor.deleteDeck()

    if (!ok) {
      notice.error('toast.error.deck-delete-failed')
      return
    }

    const on_deleted_deck = route.name === 'deck' && Number(route.params.id) === deck.id
    if (on_deleted_deck) router.push({ name: 'dashboard' })
    close(true)
  }

  return {
    onDelete,
    onResetReviews,
    deleting: editor.deleting,
    resetting_reviews: editor.resetting_reviews
  }
}
