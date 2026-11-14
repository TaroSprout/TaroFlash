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
import { useLayoutContext } from '@/layout-context/context'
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
const { answer } = useLayoutContext()

const is_desktop = computed(() => answer.value?.layout_mode === 'desktop')

const panel = computed(() => {
  if (shell?.mode.value === 'import') return 'import'

  return is_desktop.value && is_selecting?.value ? 'bulk-actions' : 'actions'
})
</script>

<template>
  <div
    data-testid="deck-hero"
    class="flex max-w-full flex-col items-center gap-6 side-dock:flex-row side-dock:items-end side-dock:max-content-2xs:flex-col side-dock:max-content-2xs:items-start side-dock:max-content-2xs:gap-4 desktop:w-max desktop:flex-col desktop:items-start"
  >
    <thumbnail :deck="deck" />

    <div
      data-testid="deck-hero__details-wrap"
      class="flex w-full flex-col gap-6 side-dock:min-w-0 side-dock:max-w-[380px] side-dock:flex-1 side-dock:max-content-2xs:gap-4 desktop:flex-none"
    >
      <deck-details :deck="deck" />

      <Transition :css="false" @enter="scaleFadeEnter" @leave="scaleFadeLeave">
        <mode-import v-if="panel === 'import'" class="hidden desktop:block" />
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
          <import-panel
            v-if="panel === 'import'"
            class="col-start-1 row-start-1 hidden desktop:block"
          />
        </Transition>
      </div>
    </div>
  </div>
</template>
