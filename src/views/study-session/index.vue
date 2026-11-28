<script setup lang="ts">
import SessionStudying from './session-studying/index.vue'
import SessionSummary from './session-summary/index.vue'
import SessionSummaryCategory from './session-summary/category-page/index.vue'
import SessionSettings from './session-settings/index.vue'
import SessionHeaderNavButton from './session-header-nav-button.vue'
import SessionHeaderMenu from './session-header-menu.vue'
import SessionProgress from './session-studying/session-progress.vue'
import SessionToolbar from './session-toolbar.vue'
import SummarySelectButton from './session-summary/summary-select-button.vue'
import { computed, ref } from 'vue'
import { type Grade } from 'ts-fsrs'
import { useI18n } from 'vue-i18n'
import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import { DialogCardPager } from '@/components/layout-kit/dialog-card'
import { emitSfx } from '@/sfx/bus'
import { clearPersistedSession } from '@/composables/study-session'
import { provideStudySessionController } from './composables/session-controller'
import { providePrimedGrade } from './session-studying/card/primed-grade-context'
import { useLayerContext } from '@/overlay'

const { deck_ids } = defineProps<{
  deck_ids: number[]
}>()

const { t } = useI18n()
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
  openSummaryCategory,
  closeSummaryCategory,
  stopSummaryEdit,
  flipSummaryEditingCard
} = provideStudySessionController({ deck_ids, onClosed })

const primed_grade = ref<Grade | null>(null)
providePrimedGrade(primed_grade)

const summary_seen = ref(false)
const stats_open = ref(false)

const phase = computed<'studying' | 'summary'>(() =>
  state.value === 'summary' ? 'summary' : 'studying'
)

const current_page = computed<'settings' | 'studying' | 'summary' | 'summary-category'>(() => {
  if (active_page.value === 'settings') return 'settings'
  if (summary_category.value) return 'summary-category'

  return phase.value
})

const nav_mode = computed<'close' | 'stop' | 'back'>(() => {
  if (current_page.value === 'settings' || current_page.value === 'summary-category') return 'back'
  if (current_page.value === 'summary' && stats_open.value) return 'back'
  if (phase.value === 'summary' || is_cover.value) return 'close'

  return 'stop'
})

/** The textured backdrop reads as busy behind the settings form, so drop it there. */
const bgx_class = computed(() =>
  active_page.value === 'settings'
    ? ''
    : 'bgx-dot-grid bgx-size-15 bgx-opacity-25 dark:bgx-opacity-10 bgx-color-(--color-raised-pattern)'
)

const title = computed(() => {
  if (active_page.value === 'settings') return t('study-session.settings.title')
  if (summary_category.value) {
    return t(`session-summary.category.${summary_category.value}-title`)
  }

  return sessionDecks.value.length === 1
    ? (sessionDecks.value[0]?.title ?? '')
    : t('study-session.multiple-decks-title')
})

/** Only on an open category page, and hidden while its editor sub-state is showing. */
const show_summary_select_button = computed(
  () => current_page.value === 'summary-category' && !summary_editing_card.value
)
const show_summary_bulk_bar = computed(
  () => current_page.value === 'summary-category' && summary_selection.is_selecting.value
)

/** Which control set fills the session window's bottom row. */
const toolbar_variant = computed<
  | 'rating'
  | 'edit'
  | 'settings-reset'
  | 'summary-edit'
  | 'bulk'
  | 'category-close'
  | 'summary-close'
  | 'payout'
>(() => {
  if (current_page.value === 'settings') return 'settings-reset'

  if (current_page.value === 'summary-category') {
    if (summary_editing_card.value) return 'summary-edit'
    return show_summary_bulk_bar.value ? 'bulk' : 'category-close'
  }

  if (current_page.value === 'summary') return stats_open.value ? 'summary-close' : 'payout'

  return editing.value ? 'edit' : 'rating'
})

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
  // Only the summary's first arrival gets the session-complete jingle; every other swap gets a light click.
  const enter_sfx = {
    settings: 'dialog.open',
    studying: 'ui.press',
    'summary-category': 'dialog.open'
  } as const

  if (current_page.value !== 'summary') {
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

  if (current_page.value === 'summary' && stats_open.value) {
    stats_open.value = false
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
  <dialog-card data-testid="study-session" :class="bgx_class" size="lg" :title="title">
    <template #header-start>
      <session-header-nav-button :mode="nav_mode" @press="onHeaderStop" />
    </template>

    <template v-if="phase === 'studying' && active_page !== 'settings'" #header-end>
      <session-header-menu
        :can_edit="can_edit"
        @edit="startEdit"
        @move="onMove"
        @delete="onDelete"
        @settings="openSettings"
      />
    </template>
    <template v-else-if="show_summary_select_button" #header-end>
      <summary-select-button
        :is_selecting="summary_selection.is_selecting.value"
        @press="onToggleSummarySelecting"
      />
    </template>

    <template #header-after>
      <session-progress
        class="absolute inset-x-0 top-0"
        :class="{ invisible: current_page !== 'studying' }"
      />
    </template>

    <template #default>
      <div data-testid="study-session__outlet" class="relative w-full h-full">
        <dialog-card-pager
          :instant="current_page !== 'summary' || summary_seen"
          @enter-start="onPaneEnterStart"
        >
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
            v-else
            key="summary"
            class="absolute inset-0 z-10"
            :results="results"
            :earnings="session_earnings"
            :stats_open="stats_open"
            @open-category="openSummaryCategory"
            @open-stats="stats_open = true"
            @close="onClosed"
          />
        </dialog-card-pager>
      </div>
    </template>

    <template #toolbar>
      <session-toolbar
        :variant="toolbar_variant"
        :prefs_are_default="prefs_are_default"
        @started="startSession"
        @flip="onToolbarFlip"
        @done="onToolbarDone"
        @reset="resetToDefaults"
        @close="onClosed"
      />
    </template>
  </dialog-card>
</template>
