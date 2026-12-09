<script setup lang="ts">
import SessionHeaderStart from './session-header-start.vue'
import SessionHeaderTitle from './session-header-title.vue'
import SessionHeaderEnd from './session-header-end.vue'
import SessionHeaderScore from './session-header-score.vue'
import SessionProgress from './session-studying/session-progress.vue'
import { computed } from 'vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import { useStudySessionContext } from './composables/study-session-context'

const { chrome } = useStudySessionContext()
const { title, chrome_screen } = chrome

const header = computed(() => chrome_screen.value.header)
</script>

<template>
  <dialog-card-header :title="title" :align="header.nav === 'menu' ? 'start' : 'center'">
    <template #start>
      <session-header-start />
    </template>

    <template v-if="header.center === 'score'" #center>
      <session-header-score />
    </template>
    <template v-else-if="header.center === 'swap-title'" #center>
      <session-header-title />
    </template>

    <template v-if="header.nav !== 'menu'" #end>
      <session-header-end />
    </template>

    <template v-if="header.nav !== 'menu'" #after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: header.progress !== 'shown' }"
      />
    </template>
  </dialog-card-header>
</template>
