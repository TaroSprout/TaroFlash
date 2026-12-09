<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import RoundCard from './round-card.vue'
import RoundLine from './round-line.vue'
import SessionHand from '../session-hand/index.vue'
import { currentIndexOf, roundPathOf } from './round-path'
import { useRoundCarousel } from '../composables/round-carousel'
import { useStudySessionContext } from '../composables/study-session-context'
import { tileInSight } from '../composables/hand-sight'
import { useMotionStore } from '@/stores/motion'
import {
  dropRoundCard,
  hideRoundLine,
  liftRoundCard,
  showRoundLine
} from '@/utils/animations/round-path'
import { handDealSwaps } from '@/utils/animations/hand-deal'
import { emitSfx } from '@/sfx/bus'
import { clearanceFrom } from '@/layout-context'

const { view, chrome } = useStudySessionContext()
const { round_target } = view
const { current_page } = chrome
const motion = useMotionStore()
const { path: path_swap, hand: hand_swap } = handDealSwaps(() => motion.prefers_reduced_motion, {
  tick: () => emitSfx('hand.tile'),
  returning: () => emitSfx('hand.deal'),
  seen: tileInSight,
  reach: clearanceFrom
})

const scroller = useTemplateRef<HTMLElement>('scroller')
const line = useTemplateRef<HTMLElement>('line')
const line_index = ref<number | null>(null)

let lifted: HTMLElement | null = null

const stops = computed(() => roundPathOf(round_target.value))
const current_index = computed(() => currentIndexOf(stops.value))
const line_stop = computed(() => stops.value[line_index.value ?? current_index.value])
const dealt = computed(() => current_page.value === 'hand')

const { centre, centred } = useRoundCarousel({
  scroller,
  initial: current_index.value,
  onMoveStart: unsettle,
  onSettle: settle
})

function settle(index: number, card: HTMLElement) {
  const lift = card.firstElementChild
  const motion_options = { instant: motion.prefers_reduced_motion }

  line_index.value = index
  lifted = lift instanceof HTMLElement ? lift : null

  if (lifted) liftRoundCard(lifted, motion_options)
  if (line.value) showRoundLine(line.value, motion_options)
}

function unsettle() {
  const motion_options = { instant: motion.prefers_reduced_motion }

  if (lifted) dropRoundCard(lifted, motion_options)
  if (line.value) hideRoundLine(line.value, motion_options)

  lifted = null
}
</script>

<template>
  <div data-testid="session-round" class="h-full w-full [container-type:size]">
    <div
      data-testid="session-round__stage"
      class="grid size-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] [--round-card-w:max(--spacing(40),min(--spacing(80),100cqw_-_2*(--spacing(6)),(50cqh_-_(--spacing(18)))*7/4))]"
    >
      <Transition :css="false" @enter="path_swap.onEnter" @leave="path_swap.onLeave">
        <div
          v-show="!dealt"
          data-testid="session-round__path-layer"
          class="relative [grid-area:1/1]"
          :inert="dealt"
        >
          <div
            ref="scroller"
            data-testid="session-round__path"
            class="edge-fade [--edge-fade-start:calc(50%-var(--round-card-w)/2)] [--edge-fade-end:calc(50%-var(--round-card-w)/2)] absolute inset-0 flex touch-pan-x snap-x snap-mandatory items-center gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain px-[calc(50%-var(--round-card-w)/2)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              v-for="(stop, index) in stops"
              :key="index"
              type="button"
              data-testid="session-round__stop"
              :data-kind="stop.kind"
              :data-centred="index === centred || undefined"
              data-deal-stop
              class="w-(--round-card-w) shrink-0 cursor-pointer snap-center snap-always [scale:var(--round-scale,1)]"
              @click="centre(index)"
            >
              <div data-testid="session-round__lift">
                <round-card :kind="stop.kind" />
              </div>
            </button>
          </div>
          <div
            data-testid="session-round__line-layer"
            data-deal-line
            class="pointer-events-none absolute inset-x-0 top-1/2 mt-[calc(var(--round-card-w)*4/7-(--spacing(3.5)))]"
          >
            <div ref="line" data-testid="session-round__line" class="opacity-0">
              <round-line v-if="line_stop" :stop="line_stop" />
            </div>
          </div>
        </div>
      </Transition>

      <Transition :css="false" @enter="hand_swap.onEnter" @leave="hand_swap.onLeave">
        <session-hand v-if="dealt" class="[grid-area:1/1]" />
      </Transition>
    </div>
  </div>
</template>
