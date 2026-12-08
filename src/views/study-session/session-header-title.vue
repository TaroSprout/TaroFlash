<script setup lang="ts">
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { chrome } = useStudySessionContext()
const { title, header_page } = chrome
const { swap } = useSessionHeaderSwap()
</script>

<template>
  <div data-testid="session-header__title-swap" class="grid min-w-0">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <h1
        :key="title"
        data-testid="session-header__title"
        class="truncate text-center font-display text-4xl text-ink [grid-area:1/1]"
        :data-header-page="header_page"
      >
        {{ title }}
      </h1>
    </Transition>
  </div>
</template>
