<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import RoundPathLayer from './round-path-layer.vue'
import SessionHand from '../session-hand/index.vue'
import { SIDE_SCALE } from './round-path'
import { useStudySessionContext } from '../composables/study-session-context'
import { tileInSight } from '../composables/hand-sight'
import { useMotionStore } from '@/stores/motion'
import { handDealSwaps, type Arrival } from '@/utils/animations/hand-deal'
import { RETURN_STRETCH, roundPathFall } from '@/utils/animations/round-path-deal'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { CASH_OUT_DURATION } from '@/utils/animations/payout-cash'
import { cashesOut } from '../session-screen-move'
import { emitSfx } from '@/sfx/bus'
import { clearanceFrom } from '@/layout-context'
import { useDialogCardViewport } from '@/components/layout-kit/dialog-card'

const ON_CUE: Arrival = { delay: 0, stretch: 1 }
const DESKTOP_CARD_ROOM = '[--round-card-room:calc(100cqw_-_2*(--spacing(6)))]'
const MOBILE_CARD_ROOM =
  '[--round-peek:--spacing(4)] [--round-card-room:calc((50cqw_+_var(--dialog-inset-start)_-_var(--round-gap)_-_var(--round-peek))/(1_-_var(--round-side-scale)/2))]'

const { view, chrome, dispatch } = useStudySessionContext()
const { run_loaded, round_return } = view
const { screen, move } = chrome
const motion = useMotionStore()
const viewport = useDialogCardViewport()
const { path: path_swap, hand: hand_swap } = handDealSwaps(() => motion.prefers_reduced_motion, {
  tick: () => emitSfx('hand.tile'),
  returning: () => emitSfx('hand.deal'),
  seen: tileInSight,
  reach: clearanceFrom,
  arrival: arrivalOf
})

const path_layer = useTemplateRef<InstanceType<typeof RoundPathLayer>>('path_layer')
const stage_style = { '--round-side-scale': SIDE_SCALE }

const dealt = computed(() => screen.value.scene === 'hand')
const path_shown = computed(() => run_loaded.value || round_return.value !== null)
const path_run = computed(() => (round_return.value?.finished.cleared === false ? 'missed' : 'run'))
const card_room = computed(() =>
  viewport.value === 'mobile' ? MOBILE_CARD_ROOM : DESKTOP_CARD_ROOM
)

function arrivalOf(): Arrival {
  if (round_return.value === null || !cashesOut(move.value)) return ON_CUE

  return { delay: CASH_OUT_DURATION, stretch: RETURN_STRETCH }
}

function onPathEnter(el: Element, done: () => void) {
  const entered = () => {
    done()
    dispatch({ type: 'round-path-entered' })
  }

  path_layer.value?.realign()
  path_swap.onEnter(el, entered)
}

function onPathLeave(el: Element, done: () => void) {
  const path = el as HTMLElement

  if (path.dataset.run !== 'missed') return path_swap.onLeave(el, done)

  emitSfx('card.shuffle')

  const fall = roundPathFall(path, {
    instant: motion.prefers_reduced_motion,
    reach: clearanceFrom
  })

  doneWhenSettled(fall, done)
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
      <Transition appear mode="out-in" :css="false" @enter="onPathEnter" @leave="onPathLeave">
        <round-path-layer
          v-if="path_shown"
          v-show="!dealt"
          :key="path_run"
          :data-run="path_run"
          ref="path_layer"
          class="[grid-area:1/1]"
          :inert="dealt"
        />
      </Transition>

      <Transition :css="false" @enter="hand_swap.onEnter" @leave="hand_swap.onLeave">
        <session-hand v-if="dealt" class="[grid-area:1/1]" />
      </Transition>
    </div>
  </div>
</template>
