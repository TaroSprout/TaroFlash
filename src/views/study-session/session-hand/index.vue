<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import HandTile from './hand-tile.vue'
import HandLoadout from './hand-loadout.vue'
import HandPouchList from './hand-pouch-list.vue'
import { handTilesOf } from './hand-tiles'
import { useStudySessionContext } from '../composables/study-session-context'
import { useHandSight } from '../composables/hand-sight'
import { usePouchAnchor } from '../composables/pouch-anchor'
import { useMotionStore } from '@/stores/motion'
import { motionTransition } from '@/utils/motion/transition'
import { pouchListEnter, pouchListLeave } from '@/utils/animations/pouch-list'

const { view } = useStudySessionContext()
const { cards, decks, pouch_open } = view
const motion = useMotionStore()
const hand = useTemplateRef<HTMLElement>('hand')
const scroller = useTemplateRef<HTMLElement>('scroller')
const pouch = usePouchAnchor(hand)
useHandSight(scroller)

const pouch_swap = motionTransition(enterPouch, (el) =>
  pouchListLeave(el, { instant: motion.prefers_reduced_motion })
)

const tiles = computed(() => handTilesOf(cards.value, decks.value))

const hand_class = computed(() => (pouch.active.value ? '[--hand-lane-gutter:--spacing(3.5)]' : ''))

const pouch_list_class = computed(() =>
  pouch.active.value
    ? 'self-start justify-self-end mt-(--pouch-top) mr-(--pouch-end) [grid-area:1/1]'
    : 'self-start justify-self-end pt-1 pr-(--dialog-px) [grid-area:1/1]'
)

function enterPouch(el: HTMLElement) {
  pouch.measure()

  return pouchListEnter(el, { instant: motion.prefers_reduced_motion })
}
</script>

<template>
  <div
    ref="hand"
    data-testid="session-hand"
    class="@container/hand grid size-full"
    :class="hand_class"
  >
    <div
      ref="scroller"
      data-testid="session-hand__scroller"
      class="[--hand-gutter:var(--hand-lane-gutter,calc(var(--dialog-px)+--spacing(16)+2*--spacing(3.5)))] @max-[40rem]/hand:[--hand-gutter:var(--hand-lane-gutter,var(--dialog-px))] edge-fade-y size-full overflow-y-auto overscroll-y-contain [grid-area:1/1] [--edge-fade-bottom:--spacing(43)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <hand-loadout class="px-(--hand-gutter) pt-1 pb-3.5" />
      <div
        data-testid="session-hand__grid"
        class="grid grid-cols-3 gap-3.5 px-(--hand-gutter) pt-1 pb-(--edge-fade-bottom)"
      >
        <hand-tile v-for="tile in tiles" :key="tile.card_id" data-deal-tile :cover="tile.cover" />
      </div>
    </div>
    <Transition :css="false" @enter="pouch_swap.onEnter" @leave="pouch_swap.onLeave">
      <hand-pouch-list v-if="pouch_open" :class="pouch_list_class" :style="pouch.style.value" />
    </Transition>
  </div>
</template>
