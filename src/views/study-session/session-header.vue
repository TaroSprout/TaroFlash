<script setup lang="ts">
import SessionHeaderStart from './session-header-start.vue'
import SessionHeaderTitle from './session-header-title.vue'
import SessionHeaderEnd from './session-header-end.vue'
import SessionHeaderScore from './session-header-score.vue'
import SessionProgress from './session-studying/session-progress.vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import { useStudySessionContext } from './composables/study-session-context'

const { chrome } = useStudySessionContext()
const { title, nav_mode, header_page } = chrome
</script>

<template>
  <dialog-card-header :title="title" :align="nav_mode === 'menu' ? 'start' : 'center'">
    <template #start>
      <session-header-start />
    </template>

    <template v-if="nav_mode === 'menu'" #center>
      <session-header-score />
    </template>
    <template v-else-if="header_page === 'round' || header_page === 'hand'" #center>
      <session-header-title />
    </template>

    <template v-if="nav_mode !== 'menu'" #end>
      <session-header-end />
    </template>

    <template v-if="nav_mode !== 'menu'" #after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: header_page !== 'studying' }"
      />
    </template>
  </dialog-card-header>
</template>
