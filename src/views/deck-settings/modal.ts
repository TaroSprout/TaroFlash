import type { ActivePage, DeckSettingsResponse } from './index.vue'

declare module '@/overlay' {
  interface ModalRegistry {
    'deck-settings': {
      props: { deck: Deck; initial_page?: ActivePage; initial_side?: CardSide }
      result: DeckSettingsResponse
    }
  }
}
