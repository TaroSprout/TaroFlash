<script setup lang="ts">
import Thumbnail from './thumbnail.vue'
import DeckDetails from './details.vue'
import Actions from './actions.vue'
import BulkActions from './bulk-actions.vue'
import ImportPanel from './import-panel.vue'
import ModeImport from '@/views/deck/mode-toolbar/mode-import.vue'
import { computed, inject } from 'vue'
import { cardEditorKey } from '@/views/deck/composables'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { useMatchMedia } from '@/composables/ui/media-query'
import {
  scaleFadeEnter,
  scaleFadeLeave,
  riseFadeEnter,
  riseFadeLeave
} from '@/utils/animations/actions-swap'

type DeckHeroProps = {
  deck: Deck
  imageUrl?: string
  hideActions?: boolean
}

const { deck, hideActions = false } = defineProps<DeckHeroProps>()

const editor = inject(cardEditorKey, null)
const shell = inject(deckViewShellKey, null)
const is_selecting = editor?.selection.is_selecting
// The hero is only sticky from xl up (see deck/index.vue) — below that the
// bulk-actions overlay has nothing stable to float above, so bulk-select
// there is handled elsewhere (mobile dock below md, mode-view between).
const is_desktop = useMatchMedia('w>=xl')

const panel = computed(() => {
  if (shell?.mode.value === 'import') return 'import'

  return is_desktop.value && is_selecting?.value ? 'bulk-actions' : 'actions'
})
</script>

<template>
  <div
    data-testid="deck-hero"
    class="flex max-w-full flex-col items-center gap-6 md:flex-row md:items-end xl:w-max xl:flex-col xl:items-start"
  >
    <thumbnail :deck="deck" />

    <div
      data-testid="deck-hero__details-wrap"
      class="flex w-full flex-col gap-6 md:min-w-0 md:flex-1 xl:flex-none"
    >
      <deck-details :deck="deck" />

      <Transition :css="false" @enter="scaleFadeEnter" @leave="scaleFadeLeave">
        <mode-import v-if="panel === 'import'" class="max-md:hidden" />
      </Transition>

      <div
        v-if="!hideActions"
        data-testid="deck-hero__actions-wrap"
        class="grid w-full items-start pb-0.5"
      >
        <Transition :css="false" @enter="scaleFadeEnter" @leave="scaleFadeLeave">
          <actions
            v-if="panel === 'actions'"
            class="col-start-1 row-start-1"
            :deck="deck"
            :is-selecting="!!is_selecting"
          />
        </Transition>

        <Transition :css="false" @enter="riseFadeEnter" @leave="riseFadeLeave">
          <bulk-actions v-if="panel === 'bulk-actions'" class="col-start-1 row-start-1" />
        </Transition>

        <Transition :css="false" @enter="scaleFadeEnter" @leave="scaleFadeLeave">
          <import-panel v-if="panel === 'import'" class="col-start-1 row-start-1 max-md:hidden" />
        </Transition>
      </div>
    </div>
  </div>
</template>
