<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'

const { t } = useI18n()

const context = useStudySessionContext()
const { all_selected, selected_count } = context.view

const has_selection = computed(() => selected_count.value > 0)

const select_all_label = computed(() =>
  all_selected.value
    ? t('session-summary.bulk-actions.deselect-all')
    : t('session-summary.bulk-actions.select-all')
)

function onToggleSelectAll() {
  context.dispatch({ type: 'intent', intent: { kind: 'toggle-select-all' } })
}

function onMoveSelected() {
  const target = { kind: 'selected' } as const

  context.dispatch({ type: 'intent', intent: { kind: 'move-cards', target } })
}

function onDeleteSelected() {
  const target = { kind: 'selected' } as const

  context.dispatch({ type: 'intent', intent: { kind: 'delete-cards', target } })
}
</script>

<template>
  <div
    data-testid="session-summary__bulk-actions"
    class="mx-auto flex w-full max-w-95 items-center gap-2"
  >
    <ui-button
      neutral
      data-testid="session-summary__bulk-actions-select-all"
      icon-only
      :icon-left="all_selected ? 'close-window-remove' : 'data-check'"
      size="xl"
      @press="onToggleSelectAll"
    >
      {{ select_all_label }}
    </ui-button>

    <ui-button
      data-testid="session-summary__bulk-actions-move"
      icon-left="move-item"
      data-palette="blue"
      full-width
      size="xl"
      :disabled="!has_selection"
      @press="onMoveSelected"
    >
      {{ t('session-summary.bulk-actions.move') }}
    </ui-button>

    <ui-button
      data-testid="session-summary__bulk-actions-delete"
      icon-left="delete"
      data-palette="danger"
      full-width
      size="xl"
      :disabled="!has_selection"
      @press="onDeleteSelected"
    >
      {{ t('session-summary.bulk-actions.delete') }}
    </ui-button>
  </div>
</template>
