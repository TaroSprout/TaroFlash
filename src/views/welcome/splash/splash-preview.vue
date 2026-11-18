<script setup lang="ts">
import { PinnedPreview, DeckDesignPreview } from '@/components/deck'
import { computed, ref, useTemplateRef } from 'vue'
import { useColumnWidth } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'

const root = useTemplateRef<HTMLElement>('root')
const is_from_lg = useColumnWidth(root, 'content').atLeast('--column-content-lg')

const preview_side = ref<CardSide>('cover')

const preview_cover: DeckCover = {
  palette: 'red',
  pattern: 'endless-clouds',
  icon: 'logo'
}

const preview_attributes: DeckCardAttributes = {
  front: { horizontal_alignment: 'center', vertical_alignment: 'center' },
  back: { horizontal_alignment: 'center', vertical_alignment: 'center' }
}

const is_below_lg = computed(() => !is_from_lg.value)

function flipPreviewSide(side: CardSide) {
  preview_side.value = side
  emitSfx('nav.page-forward')
}
</script>

<template>
  <div
    ref="root"
    data-testid="welcome-hero__preview"
    class="flex justify-center content-md:justify-end"
  >
    <deck-design-preview
      v-if="is_below_lg"
      :cover="preview_cover"
      :card_attributes="preview_attributes"
      :side="preview_side"
      @update:side="flipPreviewSide"
    />
    <pinned-preview
      v-else
      :cover="preview_cover"
      :card_attributes="preview_attributes"
      :side="preview_side"
      @update:side="flipPreviewSide"
    />
  </div>
</template>
