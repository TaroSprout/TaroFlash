<script setup lang="ts">
import SessionHeaderStart from './session-header-start.vue'
import SessionHeaderCenter from './session-header-center.vue'
import SessionHeaderEnd from './session-header-end.vue'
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

    <template v-if="header.center !== 'plain-title'" #center>
      <session-header-center />
    </template>

    <template #end>
      <session-header-end />
    </template>
  </dialog-card-header>
</template>
