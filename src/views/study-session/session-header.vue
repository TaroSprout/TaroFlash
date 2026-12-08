<script setup lang="ts">
import SessionHeaderNavButton from './session-header-nav-button.vue'
import SessionHeaderMenu from './session-header-menu.vue'
import SessionHeaderScore from './session-header-score.vue'
import SessionProgress from './session-studying/session-progress.vue'
import RoundSettingsButton from './session-round/round-settings-button.vue'
import HandPouchButton from './session-hand/hand-pouch-button.vue'
import SummarySelectButton from './session-summary/summary-select-button.vue'
import { DialogCardHeader } from '@/components/layout-kit/dialog-card'
import { useStudySessionContext } from './composables/study-session-context'
import type { SessionIntent } from './session-inputs'

const { view, chrome, dispatch } = useStudySessionContext()
const { can_edit, is_selecting } = view
const { title, nav_mode, header_page, show_summary_select_button } = chrome

const card_menu_handlers = {
  edit: () => intend({ kind: 'edit' }),
  move: () => intend({ kind: 'move-cards', target: { kind: 'active' } }),
  delete: () => intend({ kind: 'delete-cards', target: { kind: 'active' } }),
  settings: () => intend({ kind: 'open-settings' })
}

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}
</script>

<template>
  <dialog-card-header :title="title" :align="nav_mode === 'menu' ? 'start' : 'center'">
    <template #start>
      <session-header-menu
        v-if="nav_mode === 'menu'"
        ending
        :can_edit="can_edit"
        v-on="card_menu_handlers"
        @end="intend({ kind: 'back' })"
      />
      <session-header-nav-button v-else :mode="nav_mode" @press="intend({ kind: 'back' })" />
    </template>

    <template v-if="nav_mode === 'menu'" #center>
      <session-header-score />
    </template>
    <template v-else-if="header_page === 'round' || header_page === 'hand'" #center>
      <h1
        data-testid="session-header__title"
        class="truncate text-center font-display text-6xl text-ink"
      >
        {{ title }}
      </h1>
    </template>

    <template v-if="nav_mode !== 'menu'" #end>
      <session-header-menu
        v-if="header_page === 'studying'"
        :can_edit="can_edit"
        v-on="card_menu_handlers"
      />
      <round-settings-button
        v-else-if="header_page === 'round'"
        @press="intend({ kind: 'open-settings' })"
      />
      <hand-pouch-button v-else-if="header_page === 'hand'" />
      <summary-select-button
        v-else-if="show_summary_select_button"
        :is_selecting="is_selecting"
        @press="intend({ kind: 'toggle-selecting' })"
      />
    </template>

    <template v-if="nav_mode !== 'menu'" #after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: header_page !== 'studying' }"
      />
    </template>
  </dialog-card-header>
</template>
