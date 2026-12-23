import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDeckWrites } from '@/composables/data'
import { useNoticeStore } from '@/stores/notice-store'
import { buildNewDeckPayload } from '@/utils/deck/defaults'
import { emitSfx } from '@/sfx/bus'

// Module-level so the grid's "+" card, the mobile footer button, and the
// actions-panel entry — three separate call sites — share one guard; a
// create started from one can't be doubled from another.
const creating_deck = ref(false)

export function useNewDeckAction() {
  const { t } = useI18n()
  const notice = useNoticeStore()
  const { createDeck } = useDeckWrites()

  function saveNewDeck() {
    const title = t('deck.default-title')
    const payload = buildNewDeckPayload(title)

    return createDeck({ ...payload, after: null, before: null })
  }

  async function createNewDeck() {
    if (creating_deck.value) return

    creating_deck.value = true
    emitSfx('dialog.open')

    try {
      await saveNewDeck()
    } catch {
      notice.error('toast.error.deck-create-failed')
    } finally {
      creating_deck.value = false
    }
  }

  return { creating_deck, createNewDeck }
}
