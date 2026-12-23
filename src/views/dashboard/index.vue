<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCan } from '@/composables/can'
import { useDecks } from '@/composables/data'
import { useQueryErrorNotice } from '@/composables/query-error-notice'
import { useLocalRef } from '@/composables/storage'
import { useDockMode } from '@/composables/dock-mode'
import { editDecksMode } from './composables/edit-decks-mode'
import { useDashboardDock } from './composables/dashboard-dock'
import DashboardShell from './dashboard-shell.vue'
import DashboardSkeleton from './skeleton.vue'
import DashboardSection from './dashboard-section.vue'
import DashboardActionsPanel from './actions-panel/index.vue'
import DeckGrid from './deck-grid/index.vue'
import DeckGridSortOptions, { type SortOption } from './deck-grid/sort-options.vue'
import AudioReaderSection from './audio-reader-section.vue'
import DashboardTipCard from './tip-card/index.vue'

type DateSort = Exclude<SortOption, 'custom'>

const DECK_SORT_COMPARATORS: Record<DateSort, (a: Deck, b: Deck) => number> = {
  'date-created': (a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''),
  'last-updated': (a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? '')
}

const { t } = useI18n()
const can = useCan()

const { data: decks_data, error: decks_error } = useDecks()
const sort_by = useLocalRef<SortOption>('dashboard-deck-sort', 'custom')
const edit_decks_mode = editDecksMode()
const dock_mode = useDockMode<'edit_decks'>({ edit_decks: edit_decks_mode }, () => 'dialog.close')
const editing_decks = toRef(() => dock_mode.mode.value === 'edit_decks')
const effective_sort = toRef(() => (editing_decks.value ? 'custom' : sort_by.value))
const show_skeleton = toRef(() => !decks_data.value)
const has_decks = toRef(() => (decks_data.value ?? []).length > 0)
const study_decks = toRef(() => orderedDecks().filter((deck) => (deck.card_count ?? 0) > 0))

useDashboardDock({
  study_decks,
  has_decks,
  editing_decks,
  loading: show_skeleton,
  enterEditDecks: onEnterEditDecks
})

const decks = computed(orderedDecks)
const load_error = computed(() =>
  decks_error.value?.reason === 'query' ? decks_error.value : null
)

useQueryErrorNotice(load_error, 'dashboard.decks-load-error')

function orderedDecks() {
  const all = decks_data.value ?? []
  const sort = effective_sort.value

  if (sort === 'custom') return all

  const comparator = DECK_SORT_COMPARATORS[sort]

  return [...all].sort(comparator)
}

function onEnterEditDecks() {
  dock_mode.enter('edit_decks')
}
</script>

<template>
  <dashboard-skeleton v-if="show_skeleton" />

  <div v-else data-testid="dashboard" class="w-full">
    <dashboard-shell>
      <template #left>
        <dashboard-actions-panel :deck_count="decks.length" />

        <dashboard-tip-card />
      </template>

      <template #right>
        <dashboard-section :label="t('dashboard.deck-filter.all-label')">
          <template #subheader>
            <deck-grid-sort-options :selected="sort_by" @select="sort_by = $event" />
          </template>

          <deck-grid :decks="decks" :editing="editing_decks" @rearrange="onEnterEditDecks" />
        </dashboard-section>

        <audio-reader-section v-if="can.useAudioReader.value" />
      </template>
    </dashboard-shell>
  </div>
</template>
