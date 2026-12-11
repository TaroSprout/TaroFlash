import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { indexDecks, type DeckIndex } from '@/composables/study-session'

export type DeckResolution = Pick<
  DeckIndex,
  'appearanceFor' | 'schedulerFor' | 'startingSideFor'
> & {
  covers: ComputedRef<DeckCover[]>
}

export function buildDeckResolution(
  decks: MaybeRefOrGetter<readonly SessionDeck[]>
): DeckResolution {
  const index = computed(() => {
    const session_decks = toValue(decks)

    return indexDecks(session_decks)
  })
  const covers = computed(() => index.value.covers)

  return {
    appearanceFor: (id) => index.value.appearanceFor(id),
    schedulerFor: (id) => index.value.schedulerFor(id),
    startingSideFor: (id) => index.value.startingSideFor(id),
    covers
  }
}
