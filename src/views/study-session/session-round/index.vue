<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import RoundCard from './round-card.vue'
import RoundLine from './round-line.vue'
import SessionHand from '../session-hand/index.vue'
import { SIDE_SCALE, currentIndexOf, roundPathOf } from './round-path'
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
import { useDialogCardViewport } from '@/components/layout-kit/dialog-card'

const DESKTOP_CARD_ROOM = '[--round-card-room:calc(100cqw_-_2*(--spacing(6)))]'
const MOBILE_CARD_ROOM =
  '[--round-peek:--spacing(4)] [--round-card-room:calc((50cqw_+_var(--dialog-inset-start)_-_var(--round-gap)_-_var(--round-peek))/(1_-_var(--round-side-scale)/2))]'

const { t } = useI18n()
const { view, chrome } = useStudySessionContext()
const { round_target, run_climb } = view
const { screen } = chrome
const motion = useMotionStore()
const viewport = useDialogCardViewport()
const { path: path_swap, hand: hand_swap } = handDealSwaps(() => motion.prefers_reduced_motion, {
  tick: () => emitSfx('hand.tile'),
  returning: () => emitSfx('hand.deal'),
  seen: tileInSight,
  reach: clearanceFrom
})

const scroller = useTemplateRef<HTMLElement>('scroller')
const line = useTemplateRef<HTMLElement>('line')
const line_index = ref<number | null>(null)
const stage_style = { '--round-side-scale': SIDE_SCALE }

let lifted: HTMLElement | null = null

const stops = computed(() => roundPathOf(run_climb.value, round_target.value))
const current_index = computed(() => currentIndexOf(stops.value))
const line_stop = computed(() => stops.value[line_index.value ?? current_index.value])
const dealt = computed(() => screen.value.scene === 'hand')
const card_room = computed(() =>
  viewport.value === 'mobile' ? MOBILE_CARD_ROOM : DESKTOP_CARD_ROOM
)

const { centre, centred, realign } = useRoundCarousel({
  scroller,
  initial: current_index.value,
  onMoveStart: unsettle,
  onSettle: settle
})

function onPathEnter(el: Element, done: () => void) {
  realign()
  path_swap.onEnter(el, done)
}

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
      class="grid size-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] [--round-gap:--spacing(4)] [--round-card-w:max(--spacing(40),min(--spacing(80),var(--round-card-room),(50cqh_-_(--spacing(18)))*7/4))]"
      :class="card_room"
      :style="stage_style"
    >
      <Transition :css="false" @enter="onPathEnter" @leave="path_swap.onLeave">
        <div
          v-show="!dealt"
          data-testid="session-round__path-layer"
          class="relative -mr-(--dialog-inset-end) -ml-(--dialog-inset-start) [grid-area:1/1]"
          :inert="dealt"
        >
          <div
            ref="scroller"
            data-testid="session-round__path"
            class="edge-fade [--edge-fade-start:calc(var(--dialog-inset-start)+50cqw-var(--round-card-w)/2)] [--edge-fade-end:calc(var(--dialog-inset-end)+50cqw-var(--round-card-w)/2)] absolute inset-0 flex touch-pan-x snap-x snap-mandatory items-center gap-(--round-gap) overflow-x-auto overflow-y-hidden overscroll-x-contain pr-[calc(var(--dialog-inset-end)+50cqw-var(--round-card-w)/2)] pl-[calc(var(--dialog-inset-start)+50cqw-var(--round-card-w)/2)] [scroll-padding-inline:var(--dialog-inset-start)_var(--dialog-inset-end)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              v-for="(stop, index) in stops"
              :key="index"
              type="button"
              data-testid="session-round__stop"
              :data-kind="stop.kind"
              :aria-label="
                stop.kind === 'locked' ? t('study-session.round.locked-label') : undefined
              "
              :data-centred="index === centred || undefined"
              class="w-(--round-card-w) shrink-0 cursor-pointer snap-center snap-always [scale:var(--round-scale,1)]"
              @click="centre(index)"
            >
              <div data-testid="session-round__lift">
                <div data-testid="session-round__fly" data-deal-stop>
                  <round-card :stop="stop" />
                </div>
              </div>
            </button>
          </div>
          <div
            data-testid="session-round__line-layer"
            data-deal-line
            class="pointer-events-none absolute inset-x-0 top-1/2 pr-(--dialog-inset-end) pl-(--dialog-inset-start) mt-[calc(var(--round-card-w)*4/7-(--spacing(3.5)))]"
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
