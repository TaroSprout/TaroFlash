<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import HandPouchButton from './session-hand/hand-pouch-button.vue'
import { useInventoryStore } from '@/stores/inventory'
import { useStudySessionContext } from './composables/study-session-context'
import { useSessionHeaderSwap } from './composables/session-header-swap'

type PouchBadge = { count: number; badge: boolean; badge_label: string }

const { view, chrome } = useStudySessionContext()
const { pouch_open, hand_charges, pending_choice } = view
const { chrome_screen } = chrome
const { swap, intend } = useSessionHeaderSwap()
const { t } = useI18n()
const inventory = useInventoryStore()

const end = computed(() => chrome_screen.value.header.end)

const pouch_badge = computed<PouchBadge>(() =>
  chrome_screen.value.name === 'hand' ? equipBadge() : chargesBadge()
)

function equipBadge(): PouchBadge {
  const count = inventory.pouched.length
  const badge_label = t('study-session.hand.pouch-badge-sr-label', { count })

  return { count, badge: count > 0 && !inventory.loadoutFull, badge_label }
}

function chargesBadge(): PouchBadge {
  const charges = Object.values(hand_charges.value)
  const count = charges.filter((left) => left > 0).length
  const badge_label = t('study-session.studying.pouch-badge-sr-label', { count })

  return { count, badge: count > 0, badge_label }
}
</script>

<template>
  <div data-testid="session-header__end-swap" class="grid">
    <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
      <hand-pouch-button
        v-if="end === 'pouch'"
        key="pouch"
        class="[grid-area:1/1]"
        :open="pouch_open"
        :cancels="pending_choice !== null"
        v-bind="pouch_badge"
        @press="intend({ kind: 'toggle-pouch' })"
      />
    </Transition>
  </div>
</template>
