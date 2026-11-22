<script setup lang="ts">
import ToolbarBase from '@/views/deck/mode-toolbar/toolbar-base.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTag from '@/components/ui-kit/tag.vue'
import UiOptionsPanel, { type OptionsPanelEntry } from '@/components/ui-kit/options-panel/index.vue'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useBulkActions } from '@/views/deck/composables'

const { t } = useI18n()
const root = useTemplateRef<HTMLElement>('root')

const {
  actions,
  selection,
  all_cards_selected,
  has_selection,
  select_all_label,
  onToggleSelectAll,
  onCancel
} = useBulkActions()

const nav_entries = computed<OptionsPanelEntry[]>(() => [
  {
    value: 'select-all',
    label: select_all_label.value,
    trailingIcon: all_cards_selected.value ? 'close-window-remove' : 'data-check'
  },
  {
    value: 'move',
    label: t('deck-view.bulk-actions.move-deck'),
    trailingIcon: 'move-item'
  },
  {
    value: 'export',
    label: t('deck-view.bulk-actions.export-selected'),
    trailingIcon: 'card-lift'
  }
])

function onSelect(value: string) {
  if (value === 'select-all') onToggleSelectAll()
  else if (value === 'move') actions.onMoveCards()
  else if (value === 'export') {
    // Change together with the data-testid and data-value in src/components/ui-kit/options-panel/row.vue: this finds the export row the iPad share sheet points at.
    const row = root.value?.querySelector('[data-testid=options-panel__card][data-value=export]')
    actions.onExportSelection(row ?? root.value)
  }
}
</script>

<template>
  <div ref="root" data-testid="bulk-actions" class="flex w-full flex-col gap-2">
    <toolbar-base>
      <template #left>
        <ui-button
          neutral
          data-testid="bulk-actions__cancel"
          icon-only
          icon-left="close"
          @press="onCancel"
        >
          {{ t('deck-view.bulk-actions.cancel') }}
        </ui-button>
      </template>

      <template #right>
        <ui-tag
          data-testid="bulk-actions__count"
          data-palette="purple"
          fill-height
          class="bgx-diagonal-stripes bgx-opacity-10"
        >
          {{ t('deck-view.bulk-actions.count', { count: selection.selected_count.value }) }}
        </ui-tag>
      </template>
    </toolbar-base>

    <ui-options-panel :entries="nav_entries" size="lg" @select="onSelect" />

    <ui-button
      data-testid="bulk-actions__delete"
      data-palette="danger"
      full-width
      size="xl"
      :disabled="!has_selection"
      @press="actions.onDeleteCards()"
    >
      {{ t('deck-view.bulk-actions.delete-prefix') }}
      <span class="bg-(--color-on-accent) px-1 py-0.5 -rotate-5 rounded-1.5 text-(--color-accent)">
        {{ selection.selected_count.value }}
      </span>
      {{ t('deck-view.bulk-actions.delete-cards-label', selection.selected_count.value) }}
    </ui-button>
  </div>
</template>
