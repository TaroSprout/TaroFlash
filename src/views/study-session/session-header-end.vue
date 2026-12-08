<script setup lang="ts">
import SessionHeaderMenu from './session-header-menu.vue'
import RoundSettingsButton from './session-round/round-settings-button.vue'
import HandPouchButton from './session-hand/hand-pouch-button.vue'
import SummarySelectButton from './session-summary/summary-select-button.vue'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { view, chrome } = useStudySessionContext()
const { can_edit, is_selecting, pouch_open } = view
const { header_page, show_summary_select_button } = chrome
const { swap, intend, card_menu_handlers } = useSessionHeaderSwap()
</script>

<template>
  <div data-testid="session-header__end-swap" class="grid">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <session-header-menu
        v-if="header_page === 'studying'"
        key="studying"
        class="[grid-area:1/1]"
        :data-header-page="header_page"
        :can_edit="can_edit"
        v-on="card_menu_handlers"
      />
      <round-settings-button
        v-else-if="header_page === 'round'"
        key="round"
        class="[grid-area:1/1]"
        :data-header-page="header_page"
        @press="intend({ kind: 'open-settings' })"
      />
      <hand-pouch-button
        v-else-if="header_page === 'hand'"
        key="hand"
        class="[grid-area:1/1]"
        :data-header-page="header_page"
        :open="pouch_open"
        @press="intend({ kind: 'toggle-pouch' })"
      />
      <summary-select-button
        v-else-if="show_summary_select_button"
        key="summary-select"
        class="[grid-area:1/1]"
        :data-header-page="header_page"
        :is_selecting="is_selecting"
        @press="intend({ kind: 'toggle-selecting' })"
      />
    </Transition>
  </div>
</template>
