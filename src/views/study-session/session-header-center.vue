<script setup lang="ts">
import { computed } from 'vue'
import SessionHeaderScore from './session-header-score.vue'
import SessionHeaderTitle from './session-header-title.vue'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { chrome } = useStudySessionContext()
const { chrome_screen } = chrome
const { swap } = useSessionHeaderSwap()

const center = computed(() => chrome_screen.value.header.center)
</script>

<template>
  <div data-testid="session-header__center-swap" class="grid min-w-0 justify-items-center">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <session-header-score v-if="center === 'score'" key="score" class="[grid-area:1/1]" />
      <session-header-title v-else key="title" class="[grid-area:1/1]" />
    </Transition>
  </div>
</template>
