<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { emitSfx } from '@/sfx/bus'

export type SortOption = 'custom' | 'date-created' | 'last-updated'

type DeckGridSortOptionsProps = {
  selected?: SortOption
}

const { selected = 'custom' } = defineProps<DeckGridSortOptionsProps>()

const emit = defineEmits<{ select: [option: SortOption] }>()

const { t } = useI18n()

const OPTIONS: { key: SortOption; label_key: string }[] = [
  { key: 'custom', label_key: 'dashboard.deck-grid-sort.custom-label' },
  { key: 'date-created', label_key: 'dashboard.deck-grid-sort.date-created-label' },
  { key: 'last-updated', label_key: 'dashboard.deck-grid-sort.last-updated-label' }
]

function onOptionClicked(option: SortOption) {
  emitSfx(option === selected ? 'ui.deselect' : 'ui.press')
  emit('select', option)
}
</script>

<template>
  <div
    data-testid="deck-grid-sort-options"
    class="flex gap-8 text-ink-muted overflow-x-auto scroll-hidden edge-bleed edge-fade pb-2"
  >
    <span
      v-for="option in OPTIONS"
      :key="option.key"
      :data-testid="`deck-grid-sort-options__${option.key}`"
      :data-active="option.key === selected"
      class="cursor-pointer shrink-0 data-[active=true]:text-ink data-[active=true]:underline data-[active=true]:underline-offset-8"
      @click="onOptionClicked(option.key)"
    >
      {{ t(option.label_key) }}
    </span>
  </div>
</template>
