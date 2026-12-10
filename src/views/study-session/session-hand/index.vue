<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { isSlottedKey } from '@shared/powerups'
import type { ItemKey } from '@shared/items'
import HandTile from './hand-tile.vue'
import HandLoadout from './hand-loadout.vue'
import HandPouchList, { type PouchListCard } from './hand-pouch-list.vue'
import { handTileViewsOf } from './hand-tiles'
import { useStudySessionContext } from '../composables/study-session-context'
import { useHandSight } from '../composables/hand-sight'
import { usePouchAnchor } from '../composables/pouch-anchor'
import { useInventoryStore } from '@/stores/inventory'

const { view, decks: resolution } = useStudySessionContext()
const { cards, decks, pouch_open, overdue_ids } = view
const opened_at = new Date()
const inventory = useInventoryStore()
const { t } = useI18n()
const hand = useTemplateRef<HTMLElement>('hand')
const scroller = useTemplateRef<HTMLElement>('scroller')
const pouch = usePouchAnchor(hand)
useHandSight(scroller)

const tiles = computed(() =>
  handTileViewsOf(cards.value, decks.value, {
    schedulerFor: resolution.schedulerFor,
    at: opened_at,
    overdue_ids: overdue_ids.value
  })
)

const pouch_cards = computed<PouchListCard[]>(() =>
  inventory.pouched.map((key) => {
    const name = t(`shop.item.${key}.name`)
    const action_label = t('study-session.hand.pouch-equip-label', { name })

    return { key, action_label, dimmed: inventory.loadoutFull }
  })
)

const pouch_status = computed(() =>
  inventory.loadoutFull ? t('study-session.hand.pouch-full-sr-label') : undefined
)

function equip(key: ItemKey) {
  if (!isSlottedKey(key) || inventory.loadoutFull) return

  inventory.equip(key)
}
</script>

<template>
  <div ref="hand" data-testid="session-hand" class="grid size-full">
    <div data-testid="session-hand__content" class="flex min-h-0 flex-col [grid-area:1/1]">
      <hand-loadout class="-mt-0.5 shrink-0" />
      <div
        data-testid="session-hand__lane"
        class="relative -mr-(--dialog-inset-end) -ml-(--dialog-inset-start) mt-4 min-h-0 flex-1 [container-type:size]"
      >
        <div
          ref="scroller"
          data-testid="session-hand__scroller"
          data-hand-scroller
          class="edge-fade [--hand-gap:--spacing(2)] [--hand-column:calc(100cqw-var(--dialog-inset-start)-var(--dialog-inset-end))] [--hand-tile-w:min(calc((100cqh-2*var(--hand-gap))/3*7/8),calc((var(--hand-column)-2*var(--hand-gap))/3))] [--hand-block-w:calc(3*var(--hand-tile-w)+2*var(--hand-gap))] [--hand-inset-start:calc(var(--dialog-inset-start)+(var(--hand-column)-var(--hand-block-w))/2)] [--hand-inset-end:calc(var(--dialog-inset-end)+(var(--hand-column)-var(--hand-block-w))/2)] [--edge-fade-start:var(--hand-inset-start)] [--edge-fade-end:var(--hand-inset-end)] absolute inset-0 flex touch-pan-x items-center overflow-x-auto overflow-y-hidden overscroll-x-contain pr-(--hand-inset-end) pl-(--hand-inset-start) [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div
            data-testid="session-hand__grid"
            class="grid shrink-0 auto-cols-(--hand-tile-w) grid-flow-col grid-rows-3 gap-(--hand-gap)"
          >
            <hand-tile
              v-for="tile in tiles"
              :key="tile.card_id"
              data-deal-tile
              :cover="tile.cover"
              :tilt="tile.tilt"
              :order="tile.order"
              :stats="tile.stats"
            />
          </div>
        </div>
      </div>
    </div>
    <Transition :css="false" @enter="pouch.swap.onEnter" @leave="pouch.swap.onLeave">
      <hand-pouch-list
        v-if="pouch_open"
        class="relative"
        :class="pouch.placement.value"
        :style="pouch.style.value"
        :cards="pouch_cards"
        :label="t('study-session.hand.pouch-list-label')"
        :status_label="pouch_status"
        @pick="equip"
      />
    </Transition>
  </div>
</template>
