<script setup lang="ts">
import SourcePanel from '@/views/deck/card-import/source-panel.vue'
import DestinationNote from '@/views/deck/card-import/destination-note.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiSelectMenu from '@/components/ui-kit/select-menu.vue'
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLayoutContext } from '@/layout-context'
import { cardImportKey, type CardImportLayout } from '@/views/deck/composables/card-import'

const { t } = useI18n()

const draft = inject(cardImportKey)!
const { answer } = useLayoutContext()

const is_desktop = computed(() => answer.value?.layout_mode === 'desktop')

const layout_options = computed<{ value: CardImportLayout; label: string }[]>(() => [
  { value: 'grid', label: t('deck-view.card-import.layout.grid') },
  { value: 'list', label: t('deck-view.card-import.layout.list') }
])
</script>

<template>
  <div data-testid="deck-hero__import-panel" class="flex w-full flex-col gap-3">
    <source-panel v-if="is_desktop" />

    <ui-select-menu
      v-if="draft.has_cards.value"
      data-testid="deck-hero__import-layout"
      size="lg"
      :options="layout_options"
      :model-value="draft.layout.value"
      @update:model-value="draft.setLayout"
    />

    <div data-testid="deck-hero__import-actions" class="flex w-full flex-row items-center gap-2">
      <div class="min-w-0 flex-1">
        <ui-button
          data-testid="deck-hero__import-button"
          data-palette="brand"
          icon-left="card-place"
          size="lg"
          full-width
          :loading="draft.importing.value"
          :disabled="!draft.has_cards.value || draft.importing.value"
          @press="draft.commit"
        >
          {{ t('deck-view.card-import.import-button', { count: draft.cards.value.length }) }}
        </ui-button>
      </div>

      <ui-button
        neutral
        data-testid="deck-hero__import-close"
        icon-left="close"
        icon-only
        size="lg"
        @press="draft.dismiss"
      >
        {{ t('deck-view.bulk-actions.cancel') }}
      </ui-button>
    </div>

    <destination-note />
  </div>
</template>
