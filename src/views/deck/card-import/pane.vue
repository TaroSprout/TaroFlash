<script setup lang="ts">
import CardGridEmpty from '@/views/deck/card-grid/empty-state.vue'
import PreviewGrid from './preview-grid.vue'
import PreviewList from './preview-list.vue'
import { computed, inject, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useColumnWidth } from '@/composables/ui/column-width'
import { cardImportKey } from '@/views/deck/composables/card-import'

const { t } = useI18n()

const { has_cards, layout } = inject(cardImportKey)!

const root = useTemplateRef<HTMLElement>('root')
const is_roomy = useColumnWidth(root, 'content').atLeast('--column-content-md')

const preview = computed(() =>
  layout.value === 'list' && is_roomy.value ? PreviewList : PreviewGrid
)
</script>

<template>
  <div ref="root" data-testid="card-import-pane" class="w-full">
    <div
      v-if="!has_cards"
      data-testid="card-import-pane__empty-wrap"
      class="flex flex-col desktop:h-[calc(100dvh-var(--header-height)-var(--spacing)*6)]"
    >
      <card-grid-empty
        data-testid="card-import-pane__empty"
        icon="card-place"
        :show_button="false"
        :message="t('deck-view.card-import.empty-preview')"
      />
    </div>

    <component :is="preview" v-else />
  </div>
</template>
