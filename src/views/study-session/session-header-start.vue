<script setup lang="ts">
import SessionHeaderNavButton from './session-header-nav-button.vue'
import SessionHeaderMenu from './session-header-menu.vue'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { view, chrome } = useStudySessionContext()
const { can_edit } = view
const { nav_mode, header_page } = chrome
const { swap, intend, card_menu_handlers } = useSessionHeaderSwap()
</script>

<template>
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
