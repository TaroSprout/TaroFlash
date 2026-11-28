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
import { useSessionPage, useSessionToolbar } from './composables/session-page'
import { providePrimedGrade } from './session-studying/card/primed-grade-context'
import { useLayerContext } from '@/overlay'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

const { deck_ids } = defineProps<{
  deck_ids: number[]
}>()

const { close, onCloseRequest } = useLayerContext()

const {
  state,
  results,
  is_cover,
  can_edit,
  editing,
  sessionDecks,
  session_earnings,
  active_page,
  summary_stage,
  summary_category,
  summary_selection,
  summary_editing_card,
  prefs_are_default,
  requestClose,
  startSession,
  startEdit,
  flipCurrentCard,
  stopEdit,
  onMove,
  onDelete,
  openSettings,
  closeSettings,
  resetToDefaults,
  showSummaryStage,
  openSummaryCategory,
  closeSummaryCategory,
  stopSummaryEdit,
  flipSummaryEditingCard
} = provideStudySessionController({ deck_ids, onClosed })

const primed_grade = ref<Grade | null>(null)
providePrimedGrade(primed_grade)

const summary_seen = ref(false)

const { phase, current_page, header_page, nav_mode, title, chrome_hidden } = useSessionPage({
  state,
  active_page,
  summary_stage,
  summary_category,
  is_cover,
  sessionDecks
})

const { show_summary_select_button, toolbar_variant } = useSessionToolbar({
  current_page,
  summary_editing_card,
  is_selecting: summary_selection.is_selecting,
  editing
})

/** The textured backdrop reads as busy behind the settings form, so drop it there. */
const bgx_class = computed(() =>
  active_page.value === 'settings'
    ? ''
    : 'bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)'
)

onCloseRequest(() => {
  onRequestClose()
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

/** Toolbar's Flip button — a summary card's editor flips it in place, the regular editor flips the active card. */
function onToolbarFlip() {
  if (toolbar_variant.value === 'summary-edit') flipSummaryEditingCard()
  else flipCurrentCard()
}

/** Toolbar's Done button — same split as its Flip button, by which editor is open. */
function onToolbarDone() {
  if (toolbar_variant.value === 'summary-edit') stopSummaryEdit()
  else stopEdit()
}

/** Studying → stop into summary (or dismiss on the cover); summary → dismiss. */
function leaveSession() {
  if (phase.value === 'studying') requestClose()
  else onClosed()
}

/** Header nav button. Back returns to the session; otherwise leaves it. */
function onHeaderStop() {
  if (active_page.value === 'settings') {
    closeSettings()
    return
  }

  if (summary_editing_card.value) {
    stopSummaryEdit()
    return
  }

  if (summary_category.value) {
    closeSummaryCategory()
    return
  }

  if (current_page.value === 'stats') {
    showSummaryStage('payout')
    return
  }

  leaveSession()
}

/**
 * Backdrop / esc. On the settings page it dismisses a not-yet-started session
 * (still on the cover) but returns to an in-progress one; a summary card's
 * editor returns to its category page, and a category page returns to the
 * stats list; elsewhere it leaves the session as usual.
 */
function onRequestClose() {
  const dismiss_cover = active_page.value === 'settings' && is_cover.value

  if (dismiss_cover) onClosed()
  else onHeaderStop()
}

/**
 * Header Select/Done. Enters or leaves the category page's multi-select —
 * same sfx pair as the deck-view select/cancel seam (`actions.ts`
 * `onSelectCard`/`onCancelSelection`), just combined into one toggle here
 * since the header only has a single button for both directions.
 */
function onToggleSummarySelecting() {
  if (summary_selection.is_selecting.value) {
    emitSfx('ui.deselect')
    summary_selection.exitSelection()
  } else {
    emitSfx('ui.select')
    summary_selection.enterSelection()
  }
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
        :is_selecting="summary_selection.is_selecting.value"
        @nav="onHeaderStop"
        @edit="startEdit"
        @move="onMove"
        @delete="onDelete"
        @settings="openSettings"
        @toggle-select="onToggleSummarySelecting"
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
          v-else-if="summary_category"
          key="summary-category"
          class="absolute inset-0 z-10"
          :results="results"
          :category="summary_category"
        />
        <session-summary
          v-else-if="current_page === 'stats'"
          key="stats"
          class="absolute inset-0 z-10"
          :results="results"
          @open-category="openSummaryCategory"
        />
      </dialog-card-pager>
    </div>

    <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <dialog-card-toolbar v-show="!chrome_hidden" :inert="chrome_hidden">
        <session-toolbar
          :variant="toolbar_variant"
          :prefs_are_default="prefs_are_default"
          @started="startSession"
          @flip="onToolbarFlip"
          @done="onToolbarDone"
          @reset="resetToDefaults"
          @close="onClosed"
        />
      </dialog-card-toolbar>
    </Transition>

    <div
      data-testid="study-session__payout-stage"
      class="pointer-events-none relative row-span-full overflow-hidden"
    >
      <dialog-card-pager :instant="summary_seen" @enter-start="onPaneEnterStart">
        <session-payout
          v-if="current_page === 'payout'"
          key="payout"
          class="pointer-events-auto absolute inset-0"
          :results="results"
          :earnings="session_earnings"
          @open-stats="showSummaryStage('stats')"
          @close="onClosed"
        />
      </dialog-card-pager>
    </div>
  </dialog-card>
</template>
