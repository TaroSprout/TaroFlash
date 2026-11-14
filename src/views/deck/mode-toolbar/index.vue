<script setup lang="ts">
import ModeView from './mode-view.vue'
import ModeSelect from './mode-select.vue'
import { computed, inject } from 'vue'
import { cardEditorKey } from '@/views/deck/composables'
import { useLayoutContext } from '@/layout-context/context'
import { toolbarSwap } from '@/utils/animations/toolbar-swap'

const { selection } = inject(cardEditorKey)!
const { answer } = useLayoutContext()

const is_desktop = computed(() => answer.value?.layout_mode === 'desktop')

/** Select mode swaps in outside desktop layout only; desktop shows bulk actions in the deck hero. */
const toolbarComponent = computed(() =>
  selection.is_selecting.value && !is_desktop.value ? ModeSelect : ModeView
)
</script>

<template>
  <div data-testid="mode-toolbar-container" class="w-full z-10 relative">
    <Transition :css="false" @enter="toolbarSwap.onEnter" @leave="toolbarSwap.onLeave">
      <component :is="toolbarComponent" :key="toolbarComponent.__name" />
    </Transition>
    <div class="bg-surface p-2 rounded-5 absolute -inset-2 -z-1"></div>
  </div>
</template>
