<script setup lang="ts">
import SessionStudying from './session-studying/index.vue'
import SessionRound from './session-round/index.vue'
import { REWARD_FINISHES, SessionPayout } from '@/components/rewards'
import { useFinishWarmup } from '@/components/ui-kit/finish-layer'
import SessionSummary from './session-summary/index.vue'
import SessionSummaryCategory from './session-summary/category-page/index.vue'
import SessionSettings from './session-settings/index.vue'
import SessionHeader from './session-header.vue'
import SessionToolbar from './session-toolbar.vue'
import { computed, ref } from 'vue'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardPager, DialogCardToolbar } from '@/components/layout-kit/dialog-card'
import { emitSfx } from '@/sfx/bus'
import { provideStudySessionController } from './composables/session-controller'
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
const { open_category, results, payout_tally } = view
const { current_page, chrome_hidden, toolbar_variant } = context.chrome

const summary_seen = ref(false)

const toolbar_hidden = computed(() => chrome_hidden.value || toolbar_variant.value === 'none')

/** The textured backdrop reads as busy behind the settings form, so drop it there. */
const bgx_class = computed(() =>
  current_page.value === 'settings'
    ? ''
    : 'bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)'
)

onCloseRequest(() => {
  intend({ kind: 'dismiss' })
  return false
})

function intend(intent: SessionIntent) {
  dispatch({ type: 'intent', intent })
}

function onPaneEnterStart() {
  const enter_sfx = {
    round: 'ui.press',
    hand: 'ui.press',
    settings: 'dialog.open',
    studying: 'ui.press',
    stats: 'ui.press',
    'summary-category': 'dialog.open'
  } as const

  if (current_page.value !== 'payout') {
    emitSfx(enter_sfx[current_page.value])
    return
  }

  emitSfx(summary_seen.value ? 'ui.press' : 'session.complete')
  summary_seen.value = true
}
</script>

<template>
  <dialog-card data-testid="study-session" :class="bgx_class">
    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <session-header v-show="!chrome_hidden" :inert="chrome_hidden" />
    </Transition>

    <div
      data-testid="study-session__outlet"
      class="relative w-full h-full"
      :class="{ 'full-width': current_page === 'round' || current_page === 'hand' }"
    >
      <dialog-card-pager instant @enter-start="onPaneEnterStart">
        <session-settings
          v-if="current_page === 'settings'"
          key="settings"
          class="absolute inset-0 z-10"
        />
        <session-round
          v-else-if="current_page === 'round' || current_page === 'hand'"
          key="round"
        />
        <session-studying v-else-if="current_page === 'studying'" key="studying" />
        <session-summary-category
          v-else-if="open_category"
          key="summary-category"
          class="absolute inset-0 z-10"
          :results="results"
          :category="open_category"
        />
        <session-summary
          v-else-if="current_page === 'stats'"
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
      <dialog-card-pager :instant="summary_seen" @enter-start="onPaneEnterStart">
        <session-payout
          v-if="current_page === 'payout'"
          key="payout"
          class="pointer-events-auto absolute inset-0"
          :results="results"
          :tally="payout_tally"
          :earnings="session_earnings"
          @open-stats="intend({ kind: 'show-stats' })"
          @close="intend({ kind: 'exit' })"
        />
      </dialog-card-pager>
    </div>
  </dialog-card>
</template>
