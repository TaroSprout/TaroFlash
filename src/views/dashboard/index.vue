<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMemberDecksQuery } from '@/api/decks'
import { useNoticeStore } from '@/stores/notice-store'
import { useCan } from '@/composables/can'
import { useLocalRef } from '@/composables/storage/local-ref'
import { useDockMode } from '@/composables/dock-mode'
import type { DockSlot } from '@/components/dock/resolve'
import DashboardShell from './dashboard-shell.vue'
import DashboardSkeleton from './skeleton.vue'
import DashboardSection from './dashboard-section.vue'
import DashboardActionsPanel from './actions-panel/index.vue'
import DashboardMobileFooter from './mobile-footer/index.vue'
import ReviewInbox from './review-inbox/index.vue'
import DeckGrid from './deck-grid/index.vue'
import DeckGridSortOptions, { type SortOption } from './deck-grid/sort-options.vue'
import AudioReaderSection from './audio-reader-section.vue'
import DashboardTipCard from './tip-card/index.vue'

const DECK_SORT_COMPARATORS: Record<SortOption, (a: Deck, b: Deck) => number> = {
  custom: (a, b) => (a.rank ?? 0) - (b.rank ?? 0),
  'date-created': (a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''),
  'last-updated': (a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? '')
}

const { t } = useI18n()
const notice = useNoticeStore()
const can = useCan()

const { data: decks_data, error: decks_error } = useMemberDecksQuery()
const sort_by = useLocalRef<SortOption>('dashboard-deck-sort', 'custom')
const dock_mode = useDockMode<'edit_decks'>(
  {
    edit_decks: {
      sfx: 'dialog.open',
      esc_leaves: true,
      keys: ({ leave }) => {
        const phone: DockSlot = { kind: 'taro-phone' }
        const done: DockSlot = {
          kind: 'key',
          main: true,
          key: {
            icon: 'stop',
            label: t('dashboard.dock.done-label'),
            palette: 'yellow',
            icon_only: true,
            onPress: leave
          }
        }

        return { bottom_dock: [phone, done], side_dock: { top: [phone], foot: [done] } }
      }
    }
  },
  () => 'dialog.close'
)
const editing_decks = computed(() => dock_mode.mode.value === 'edit_decks')
/**
 * Edit mode always shows rank order — reorder curation only makes sense
 * against the ranking it edits. Grace on its own does not override the
 * chosen sort.
 */
const effective_sort = computed(() => (editing_decks.value ? 'custom' : sort_by.value))
// Pending creates sit outside every sort, always last (→ new-deck-action.ts,
// deck-grid/index.vue) — none of the comparators above have a real
// created_at/updated_at/rank to place them by.
const decks = computed(() => {
  const all = decks_data.value ?? []
  const settled = all
    .filter((deck) => !deck.pending)
    .sort(DECK_SORT_COMPARATORS[effective_sort.value])
  const pending = all.filter((deck) => deck.pending)

  return [...settled, ...pending]
})

watch(decks_error, (err) => {
  if (err) notice.error(t('dashboard.decks-load-error'))
})

function onToggleEditDecks() {
  if (editing_decks.value) dock_mode.leave()
  else dock_mode.enter('edit_decks')
}

function onEnterEditDecks() {
  dock_mode.enter('edit_decks')
}

const due_decks = computed(() => {
  return decks.value
    .filter((deck) => (deck.due_count ?? 0) > 0)
    .sort((a, b) => (b.due_count ?? 0) - (a.due_count ?? 0))
})

const show_skeleton = computed(() => !decks_data.value)
</script>

<template>
  <dashboard-skeleton v-if="show_skeleton" />

  <div v-else data-testid="dashboard" class="w-full">
    <dashboard-shell>
      <template #left>
        <dashboard-actions-panel
          :due_decks="due_decks"
          :editing_decks="editing_decks"
          :has_decks="decks.length > 0"
          @toggle-edit-decks="onToggleEditDecks"
        />

        <dashboard-tip-card />
      </template>

      <template #right>
        <dashboard-section
          v-if="due_decks.length > 0"
          :label="t('dashboard.deck-filter.due-label')"
        >
          <review-inbox :due_decks="due_decks" :editing="editing_decks" />
        </dashboard-section>

        <dashboard-section :label="t('dashboard.deck-filter.all-label')">
          <template #subheader>
            <deck-grid-sort-options :selected="sort_by" @select="sort_by = $event" />
          </template>

          <deck-grid :decks="decks" :editing="editing_decks" @rearrange="onEnterEditDecks" />
        </dashboard-section>

        <audio-reader-section v-if="can.useAudioReader.value" />
      </template>
    </dashboard-shell>

    <dashboard-mobile-footer
      :due_decks="due_decks"
      :editing_decks="editing_decks"
      :has_decks="decks.length > 0"
      @toggle-edit-decks="onToggleEditDecks"
    />
  </div>
</template>
