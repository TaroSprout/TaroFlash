<script setup lang="ts">
import SessionStudying from './session-studying/index.vue'
import SessionPayout from './session-payout/index.vue'
import SessionSummary from './session-summary/index.vue'
import SessionSummaryCategory from './session-summary/category-page/index.vue'
import SessionSettings from './session-settings/index.vue'
import SessionHeader from './session-header.vue'
import SessionToolbar from './session-toolbar.vue'
import { computed, ref } from 'vue'
import { type Grade } from 'ts-fsrs'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardPager, DialogCardToolbar } from '@/components/layout-kit/dialog-card'
import { emitSfx } from '@/sfx/bus'
import { clearPersistedSession } from '@/composables/study-session'
import { provideStudySessionController } from './composables/session-controller'
import { useSessionChrome } from './composables/session-page'
import { providePrimedGrade } from './session-studying/card/primed-grade-context'
import { useLayerContext } from '@/overlay'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

const { deck_ids } = defineProps<{
  deck_ids: number[]
}>()

const { close, onCloseRequest } = useLayerContext()

const {
  navigator,
  study,
  summary,
  prefs,
  results,
  sessionDecks,
  session_earnings,
  onMove,
  onDelete,
  flipEditingCard
} = provideStudySessionController({ deck_ids, onClosed })
const {
  position,
  can_edit,
  is_selecting,
  open_category,
  startEdit,
  stopEdit,
  openSettings,
  showStats,
  back,
  dismiss
} = navigator
const { startSession } = study
const { onOpenCategory: openCategory, toggleSelecting } = summary
const { is_default: prefs_are_default, resetToDefaults } = prefs

const primed_grade = ref<Grade | null>(null)
providePrimedGrade(primed_grade)

const summary_seen = ref(false)

const {
  current_page,
  header_page,
  nav_mode,
  title,
  chrome_hidden,
  toolbar_variant,
  show_summary_select_button
} = useSessionChrome(position, sessionDecks)

/** The textured backdrop reads as busy behind the settings form, so drop it there. */
const bgx_class = computed(() =>
  current_page.value === 'settings'
    ? ''
    : 'bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)'
)

onCloseRequest(() => {
  dismiss()
  return false
})

/** Early close (close button / backdrop / esc before any review). */
function onClosed() {
  clearPersistedSession()
  close()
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
        @nav="back"
        @edit="startEdit"
        @move="onMove"
        @delete="onDelete"
        @settings="openSettings"
        @toggle-select="toggleSelecting"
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
          @open-category="openCategory"
        />
      </dialog-card-pager>
    </div>

    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <dialog-card-toolbar v-show="!chrome_hidden" :inert="chrome_hidden">
        <session-toolbar
          :variant="toolbar_variant"
          :prefs_are_default="prefs_are_default"
          @started="startSession"
          @flip="flipEditingCard"
          @done="stopEdit"
          @reset="resetToDefaults"
          @close="onClosed"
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
          :earnings="session_earnings"
          @open-stats="showStats"
          @close="onClosed"
        />
      </dialog-card-pager>
    </div>
  </dialog-card>
</template>
