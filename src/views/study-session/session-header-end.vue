<script setup lang="ts">
import { computed } from 'vue'
import HandPouchButton from './session-hand/hand-pouch-button.vue'
import SummarySelectButton from './session-summary/summary-select-button.vue'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { view, chrome } = useStudySessionContext()
const { is_selecting, pouch_open } = view
const { chrome_screen } = chrome
const { swap, intend } = useSessionHeaderSwap()

const end = computed(() => chrome_screen.value.header.end)
</script>

<template>
  <div data-testid="session-header__end-swap" class="grid">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <hand-pouch-button
        v-if="end === 'pouch'"
        key="pouch"
        class="[grid-area:1/1]"
        :open="pouch_open"
        @press="intend({ kind: 'toggle-pouch' })"
      />
      <summary-select-button
        v-else-if="end === 'select'"
        key="select"
        class="[grid-area:1/1]"
        :is_selecting="is_selecting"
        @press="intend({ kind: 'toggle-selecting' })"
      />
    </Transition>
  </div>
</template>
