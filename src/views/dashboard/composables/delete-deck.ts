import { useAlert } from '@/composables/alert'
import { useDeckWrites } from '@/composables/data'
import { useNoticeStore } from '@/stores/notice-store'

export function useDeleteDeck() {
  const alert = useAlert()
  const notice = useNoticeStore()
  const deck_writes = useDeckWrites()

  function confirmDelete() {
    const { response } = alert.warn({
      title: 'alert.delete-deck.title',
      message: 'alert.delete-deck.message',
      confirmLabel: 'alert.delete-deck.confirm',
      confirmAudio: 'card.delete'
    })

    return response
  }

  async function deleteDeck({ id }: Deck) {
    const confirmed = await confirmDelete()

    if (!confirmed) return

    try {
      await deck_writes.deleteDeck({ id })
    } catch {
      notice.error('toast.error.deck-delete-failed')
    }
  }

  return { deleteDeck }
}
