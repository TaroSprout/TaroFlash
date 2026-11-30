<script setup lang="ts">
import SessionStudying from './session-studying/index.vue'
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
import { useSessionChrome } from './composables/session-page'
import type { SessionIntent } from './session-presenter'
import { useLayerContext } from '@/overlay'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

const { deck_ids } = defineProps<{
  deck_ids: number[]
}>()

const { close, onCloseRequest } = useLayerContext()
useFinishWarmup(REWARD_FINISHES)

const { context, prefs, session_earnings } = provideStudySessionController({
  deck_ids,
  onClosed: close
})
const { view, dispatch } = context
const { position, can_edit, is_selecting, open_category, results, decks, payout_tally } = view
const { is_default: prefs_are_default, resetToDefaults } = prefs

const summary_seen = ref(false)

const {
  current_page,
  header_page,
  nav_mode,
  title,
  chrome_hidden,
  toolbar_variant,
  show_summary_select_button
} = useSessionChrome(position, decks)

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
  <dialog-card data-testid="study-session" :class="bgx_class" size="lg">
    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <session-header
        v-show="!chrome_hidden"
        :inert="chrome_hidden"
        :title="title"
        :nav_mode="nav_mode"
        :current_page="header_page"
        :can_edit="can_edit"
        :show_summary_select_button="show_summary_select_button"
        :is_selecting="is_selecting"
        @nav="intend({ kind: 'back' })"
        @edit="intend({ kind: 'edit' })"
        @move="intend({ kind: 'move-cards', target: { kind: 'active' } })"
        @delete="intend({ kind: 'delete-cards', target: { kind: 'active' } })"
        @settings="intend({ kind: 'open-settings' })"
        @toggle-select="intend({ kind: 'toggle-selecting' })"
      />
    </Transition>

    <div data-testid="study-session__outlet" class="relative w-full h-full">
      <dialog-card-pager instant @enter-start="onPaneEnterStart">
        <session-settings
          v-if="current_page === 'settings'"
          key="settings"
          class="absolute inset-0 z-10"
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
      <dialog-card-toolbar v-show="!chrome_hidden" :inert="chrome_hidden">
        <session-toolbar
          :variant="toolbar_variant"
          :prefs_are_default="prefs_are_default"
          @started="intend({ kind: 'start' })"
          @flip="intend({ kind: 'flip' })"
          @done="intend({ kind: 'stop-edit' })"
          @reset="resetToDefaults"
          @close="intend({ kind: 'exit' })"
        />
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
