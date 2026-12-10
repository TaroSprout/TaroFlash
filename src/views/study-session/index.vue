<script setup lang="ts">
import SessionStudying from './session-studying/index.vue'
import SessionRound from './session-round/index.vue'
import { REWARD_FINISHES, SessionPayout } from '@/components/rewards'
import { useFinishWarmup } from '@/components/ui-kit/finish-layer'
import SessionSummary from './session-summary/index.vue'
import SessionSummaryCategory from './session-summary/category-page/index.vue'
import SessionHeader from './session-header.vue'
import SessionToolbar from './session-toolbar.vue'
import { computed } from 'vue'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardPager, DialogCardToolbar } from '@/components/layout-kit/dialog-card'
import { emitSfx } from '@/sfx/bus'
import { provideStudySessionController } from './composables/session-controller'
import { enterSfxOf, payoutEntry } from './session-screen-move'
import type { SessionIntent } from './session-inputs'
import { useLayerContext } from '@/overlay'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

const { deck_ids } = defineProps<{
  deck_ids: number[]
}>()

const { close, onCloseRequest } = useLayerContext()
useFinishWarmup(REWARD_FINISHES)

const { context, session_earnings } = provideStudySessionController({
  deck_ids,
  onClosed: close
})
const { view, dispatch } = context
const { open_category, results, payout_tally, payout_beat } = view
const { screen, move, chrome_screen } = context.chrome

const chrome_hidden = computed(() => screen.value.chrome === 'hidden')
const toolbar_hidden = computed(() => chrome_hidden.value || chrome_screen.value.toolbar === 'none')
const payout_instant = computed(() => payoutEntry(move.value) === 'instant')

onCloseRequest(() => {
  intend({ kind: 'dismiss' })
  return false
})

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}

function onPaneEnterStart() {
  const role = enterSfxOf(move.value)

  emitSfx(role)
}
</script>

<template>
  <dialog-card
    data-testid="study-session"
    class="bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)"
  >
    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <session-header v-show="!chrome_hidden" :inert="chrome_hidden" />
    </Transition>

    <div
      data-testid="study-session__outlet"
      class="relative w-full h-full"
      :class="{ 'full-width': screen.full_width }"
    >
      <dialog-card-pager instant @enter-start="onPaneEnterStart">
        <session-round v-if="screen.pane === 'round'" key="round" />
        <session-studying v-else-if="screen.pane === 'studying'" key="studying" />
        <session-summary-category
          v-else-if="screen.pane === 'summary-category' && open_category"
          key="summary-category"
          class="absolute inset-0 z-10"
          :results="results"
          :category="open_category"
        />
        <session-summary
          v-else-if="screen.pane === 'stats'"
          key="stats"
          class="absolute inset-0 z-10"
          :results="results"
          @open-category="(category) => intend({ kind: 'open-category', category })"
        />
      </dialog-card-pager>
    </div>

    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <dialog-card-toolbar v-show="!toolbar_hidden" :inert="toolbar_hidden">
        <session-toolbar />
      </dialog-card-toolbar>
    </Transition>

    <div
      data-testid="study-session__payout-stage"
      class="pointer-events-none relative row-span-full"
    >
      <dialog-card-pager :instant="payout_instant" @enter-start="onPaneEnterStart">
        <session-payout
          v-if="screen.pane === 'payout'"
          key="payout"
          class="pointer-events-auto absolute inset-0"
          :results="results"
          :tally="payout_tally"
          :earnings="session_earnings"
          :beat="payout_beat"
          @filled="(award_count) => dispatch({ type: 'payout-filled', award_count })"
          @dealt="dispatch({ type: 'payout-dealt' })"
          @settled="dispatch({ type: 'payout-settled' })"
          @open-stats="intend({ kind: 'show-stats' })"
          @close="intend({ kind: 'exit' })"
        />
      </dialog-card-pager>
    </div>
  </dialog-card>
</template>
