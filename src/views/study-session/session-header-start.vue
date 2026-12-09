<script setup lang="ts">
import { computed } from 'vue'
import SessionHeaderNavButton from './session-header-nav-button.vue'
import SessionHeaderMenu from './session-header-menu.vue'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

const { view, chrome } = useStudySessionContext()
const { can_edit } = view
const { chrome_screen } = chrome
const { swap, intend, card_menu_handlers } = useSessionHeaderSwap()

const nav = computed(() => chrome_screen.value.header.nav)
</script>

<template>
  <div data-testid="session-header__start-swap" class="grid">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <session-header-menu
        v-if="nav === 'menu'"
        key="menu"
        class="[grid-area:1/1]"
        ending
        :can_edit="can_edit"
        v-on="card_menu_handlers"
        @end="intend({ kind: 'back' })"
      />
      <session-header-nav-button
        v-else
        :key="nav"
        class="[grid-area:1/1]"
        :mode="nav"
        @press="intend({ kind: 'back' })"
      />
    </Transition>
  </div>
</template>
