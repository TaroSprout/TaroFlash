<script setup lang="ts">
import { ref } from 'vue'
import ReviewInboxItem from './item.vue'
import { openModal } from '@/overlay'
import { useDragScroll } from '@/composables/ui'
import { emitSfx } from '@/sfx/bus'

type ReviewInboxProps = {
  due_decks: Deck[]
  editing?: boolean
}

const { due_decks, editing = false } = defineProps<ReviewInboxProps>()

const items_el = ref<HTMLElement | null>(null)

useDragScroll(items_el)

function onItemClicked(deck: Deck) {
  if (editing) {
    emitSfx('ui.rejected')
    return
  }

  openModal('study-session', { deck_ids: [deck.id] })
}
</script>

<template>
  <div data-testid="review-inbox" class="relative w-full select-none flex -mt-1.5">
    <div
      ref="items_el"
      data-testid="review-inbox__items"
      class="relative flex-1 min-w-0 flex gap-3 overflow-x-auto overflow-y-hidden snap-x snap-mandatory scroll-hidden edge-bleed edge-fade data-dragging:*:cursor-grabbing pt-1.5 rounded-4"
    >
      <review-inbox-item
        v-for="deck in due_decks"
        :key="deck.id"
        :deck="deck"
        :disabled="editing"
        class="snap-start shrink-0"
        @click="onItemClicked(deck)"
      />
    </div>
  </div>
</template>
