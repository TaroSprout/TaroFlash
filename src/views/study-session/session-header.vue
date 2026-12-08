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
import { useMotionStore } from '@/stores/motion'
import { headerSwap } from '@/utils/animations/header-swap'
import type { SessionIntent } from './session-inputs'
import type { SessionPageName } from './session-chrome'

const DEAL_PAGES: SessionPageName[] = ['round', 'hand']

const { view, chrome, dispatch } = useStudySessionContext()
const { can_edit, is_selecting } = view
const { title, nav_mode, header_page, show_summary_select_button } = chrome
const motion = useMotionStore()
const swap = headerSwap({
  pages: DEAL_PAGES,
  page: () => header_page.value,
  instant: () => motion.prefers_reduced_motion
})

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
      <div data-testid="session-header__start-swap" class="grid">
        <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
          <session-header-menu
            v-if="nav_mode === 'menu'"
            key="menu"
            class="[grid-area:1/1]"
            :data-header-page="header_page"
            ending
            :can_edit="can_edit"
            v-on="card_menu_handlers"
            @end="intend({ kind: 'back' })"
          />
          <session-header-nav-button
            v-else
            :key="nav_mode"
            class="[grid-area:1/1]"
            :data-header-page="header_page"
            :mode="nav_mode"
            @press="intend({ kind: 'back' })"
          />
        </Transition>
      </div>
    </template>

    <template v-if="nav_mode === 'menu'" #center>
      <session-header-score />
    </template>
    <template v-else-if="header_page === 'round' || header_page === 'hand'" #center>
      <div data-testid="session-header__title-swap" class="grid min-w-0">
        <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
          <h1
            :key="title"
            data-testid="session-header__title"
            class="truncate text-center font-display text-6xl text-ink [grid-area:1/1]"
            :data-header-page="header_page"
          >
            {{ title }}
          </h1>
        </Transition>
      </div>
    </template>

    <template v-if="nav_mode !== 'menu'" #end>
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

    <template v-if="nav_mode !== 'menu'" #after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: header_page !== 'studying' }"
      />
    </template>
  </dialog-card-header>
</template>
