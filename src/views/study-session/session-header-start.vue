<script setup lang="ts">
import { computed } from 'vue'
import SessionHeaderNavButton from './session-header-nav-button.vue'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { chrome } = useStudySessionContext()
const { chrome_screen } = chrome
const { swap, intend } = useSessionHeaderSwap()

const nav = computed(() => chrome_screen.value.header.nav)
</script>

<template>
  <div data-testid="session-header__start-swap" class="grid">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <session-header-nav-button
        :key="nav"
        class="[grid-area:1/1]"
        :mode="nav"
        @press="intend({ kind: 'back' })"
      />
    </Transition>
  </div>
</template>
