<script setup lang="ts">
import SessionHeaderNavButton from './session-header-nav-button.vue'
import SessionHeaderMenu from './session-header-menu.vue'
import SessionProgress from './session-studying/session-progress.vue'
import SummarySelectButton from './session-summary/summary-select-button.vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import type { SessionPageName } from './composables/session-page'

type SessionHeaderProps = {
  title: string
  nav_mode: 'close' | 'stop' | 'back'
  current_page: SessionPageName
  can_edit: boolean
  show_summary_select_button: boolean
  is_selecting: boolean
}

const { title, nav_mode, current_page, can_edit, show_summary_select_button, is_selecting } =
  defineProps<SessionHeaderProps>()

const emit = defineEmits<{
  (e: 'nav'): void
  (e: 'edit'): void
  (e: 'move'): void
  (e: 'delete'): void
  (e: 'settings'): void
  (e: 'toggle-select'): void
}>()
</script>

<template>
  <dialog-card-header :title="title">
    <template #start>
      <session-header-nav-button :mode="nav_mode" @press="emit('nav')" />
    </template>

    <template #end>
      <session-header-menu
        v-if="current_page === 'studying'"
        :can_edit="can_edit"
        @edit="emit('edit')"
        @move="emit('move')"
        @delete="emit('delete')"
        @settings="emit('settings')"
      />
      <summary-select-button
        v-else-if="show_summary_select_button"
        :is_selecting="is_selecting"
        @press="emit('toggle-select')"
      />
    </template>

    <template #after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: current_page !== 'studying' }"
      />
    </template>
  </dialog-card-header>
</template>
