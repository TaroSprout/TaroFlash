<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import RoundCard from './round-card.vue'
import RoundLine from './round-line.vue'
import { currentIndexOf, roundPathOf } from './round-path'
import { useRoundCarousel } from '../composables/round-carousel'
import { useStudySessionContext } from '../composables/study-session-context'
import { useMotionStore } from '@/stores/motion'
import {
  dropRoundCard,
  hideRoundLine,
  liftRoundCard,
  showRoundLine
} from '@/utils/animations/round-path'

defineExpose({ realign: () => realign() })

const { t } = useI18n()
const { view } = useStudySessionContext()
const { round_target, run_climb } = view
const motion = useMotionStore()

const scroller = useTemplateRef<HTMLElement>('scroller')
const line = useTemplateRef<HTMLElement>('line')
const line_index = ref<number | null>(null)

let lifted: HTMLElement | null = null

const stops = computed(() => roundPathOf(run_climb.value, round_target.value))
const current_index = computed(() => currentIndexOf(stops.value))
const line_stop = computed(() => stops.value[line_index.value ?? current_index.value])

const { centre, centred, realign } = useRoundCarousel({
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
  <div
    data-testid="session-round__path-layer"
    class="relative -mr-(--dialog-inset-end) -ml-(--dialog-inset-start)"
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
        :aria-label="stop.kind === 'locked' ? t('study-session.round.locked-label') : undefined"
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
</template>
