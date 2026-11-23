<script setup lang="ts">
import Thumbnail from './thumbnail.vue'
import DeckDetails from './details.vue'
import Actions from './actions.vue'
import BulkActions from './bulk-actions.vue'
import ImportPanel from './import-panel.vue'
import { computed, inject } from 'vue'
import { cardEditorKey } from '@/views/deck/composables'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { useColumnWidth } from '@/layout-context'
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

const has_sidebar = useColumnWidth('content').atLeast('--column-content-mxl')

const panel = computed(() => {
  if (shell?.mode.value === 'import') return 'import'

  return has_sidebar.value && is_selecting?.value ? 'bulk-actions' : 'actions'
})
</script>

<template>
  <div
    data-testid="deck-hero"
    class="flex max-w-full flex-col items-center gap-3 content-mxl:w-max content-mxl:gap-6 content-mxl:flex-col content-mxl:items-start"
  >
    <thumbnail :deck="deck" />

    <div
      data-testid="deck-hero__details-wrap"
      class="flex w-95 max-w-full flex-col gap-6 content-mxl:w-full content-mxl:flex-none"
    >
      <deck-details :deck="deck" />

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
          <import-panel
            v-if="panel === 'import'"
            class="col-start-1 row-start-1 hidden content-mxl:block"
          />
        </Transition>
      </div>
    </div>
  </div>
</template>
