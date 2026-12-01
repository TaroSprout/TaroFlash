<script setup lang="ts">
import SessionHeaderNavButton from './session-header-nav-button.vue'
import SessionHeaderMenu from './session-header-menu.vue'
import SessionProgress from './session-studying/session-progress.vue'
import SummarySelectButton from './session-summary/summary-select-button.vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import { useStudySessionContext } from './composables/study-session-context'
import type { SessionIntent } from './session-inputs'

const { view, chrome, dispatch } = useStudySessionContext()
const { can_edit, is_selecting } = view
const { title, nav_mode, header_page, show_summary_select_button } = chrome

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}
</script>

<template>
  <dialog-card-header :title="title">
    <template #start>
      <session-header-nav-button :mode="nav_mode" @press="intend({ kind: 'back' })" />
    </template>

    <template #end>
      <session-header-menu
        v-if="header_page === 'studying'"
        :can_edit="can_edit"
        @edit="intend({ kind: 'edit' })"
        @move="intend({ kind: 'move-cards', target: { kind: 'active' } })"
        @delete="intend({ kind: 'delete-cards', target: { kind: 'active' } })"
        @settings="intend({ kind: 'open-settings' })"
      />
      <summary-select-button
        v-else-if="show_summary_select_button"
        :is_selecting="is_selecting"
        @press="intend({ kind: 'toggle-selecting' })"
      />
    </template>

    <template #after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: header_page !== 'studying' }"
      />
    </template>
  </dialog-card-header>
</template>
