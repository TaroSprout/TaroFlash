<script setup lang="ts">
import Card from '@/components/card/index.vue'
import { useGridGeometry, useParentScrollMargin, useVirtualGrid } from '@/composables/ui'
import { inject, useTemplateRef } from 'vue'
import { cardEditorKey } from '@/views/deck/composables'
import { cardImportKey } from '@/views/deck/composables/card-import'

const OVERSCAN = 2

const { card_attributes } = inject(cardEditorKey)!
const { cards } = inject(cardImportKey)!

const root_el = useTemplateRef<HTMLElement>('root_el')
const grid_el = useTemplateRef<HTMLElement>('grid_el')

const { scroll_margin, measure: measureScrollMargin } = useParentScrollMargin(root_el, {
  onMeasure: () => virtualizer.value.measure()
})

const { columns, row_pitch, measured } = useGridGeometry(grid_el, {
  onMeasure: measureScrollMargin
})

const { virtualizer, visible_items, grid_offset } = useVirtualGrid({
  count: () => cards.value.length,
  columns,
  row_pitch,
  measured,
  scroll_margin,
  overscan: OVERSCAN
})
</script>

<template>
  <div ref="root_el" data-testid="card-import-preview-grid" class="w-full py-2">
    <div
      data-testid="card-import-preview-grid__viewport"
      class="relative w-full"
      :style="{ height: measured ? `${virtualizer.getTotalSize()}px` : '0px' }"
    >
      <div
        ref="grid_el"
        data-testid="card-import-preview-grid__grid"
        class="card-grid absolute inset-x-0 top-0"
        :style="{ transform: `translateY(${grid_offset}px)` }"
      >
        <div
          v-for="item in visible_items"
          :key="item.index"
          data-testid="card-import-preview-grid__item"
          class="aspect-card"
        >
          <card
            :front_text="cards[item.index].front_text"
            :back_text="cards[item.index].back_text"
            side="front"
            :card_attributes="card_attributes"
          />
        </div>
      </div>
    </div>
  </div>
</template>
