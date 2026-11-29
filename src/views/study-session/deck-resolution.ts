import {
  computed,
  provide,
  toValue,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter
} from 'vue'
import { injectRequired } from '@/composables/inject-required'
import { indexDecks, type DeckIndex } from './deck-index'

export type DeckResolution = Pick<
  DeckIndex,
  'appearanceFor' | 'schedulerFor' | 'startingSideFor' | 'thresholdFor'
> & {
  covers: ComputedRef<DeckCover[]>
}

const DeckResolutionKey: InjectionKey<DeckResolution> = Symbol('study-session.deck-resolution')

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
    thresholdFor: (id) => index.value.thresholdFor(id),
    covers
  }
}

export function provideDeckResolution(resolution: DeckResolution) {
  provide(DeckResolutionKey, resolution)
}

export function useDeckResolution(): DeckResolution {
  return injectRequired(DeckResolutionKey, 'No DeckResolution provided above this component')
}
