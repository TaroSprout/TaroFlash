<script setup lang="ts">
import { useTemplateRef, type ComponentPublicInstance } from 'vue'
import { useRouter } from 'vue-router'
import DeckGridItem from './item.vue'
import { NewDeckCard } from '@/components/deck'
import { useGridReflow } from '@/composables/ui'
import { popDeckIn, popDeckOut } from '@/utils/animations/deck-grid'
import { useDeckGridReorder } from './use-deck-grid-reorder'
import { useDeckGrace } from '@/composables/deck'
import { useNewDeckAction } from '../composables/new-deck-action'

type DeckGridProps = {
  decks: Deck[]
  editing?: boolean
}

const { decks, editing = false } = defineProps<DeckGridProps>()

const emit = defineEmits<{
  rearrange: []
}>()

const router = useRouter()
const { creating_deck, createNewDeck } = useNewDeckAction()
const grid = useTemplateRef<ComponentPublicInstance>('grid')

const reorder = useDeckGridReorder(
  () => grid.value?.$el,
  () => decks,
  () => editing
)

/**
 * Locked-deck ids during downgrade grace, recomputed from local rank so a
 * reorder across the 10th position updates the dim/lock optimistically.
 */
const { lockedIds } = useDeckGrace(() => decks)

const { reflowing } = useGridReflow(() => decks.length)

function onDeckClicked(deck: Deck) {
  if (deck.pending) return

  router.push({ name: 'deck', params: { id: deck.id } })
}

function onDeckLeave(cell: Element, done: () => void) {
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = cell as HTMLElement
  const style = (cell as HTMLElement).style

  style.position = 'absolute'
  style.left = `${offsetLeft}px`
  style.top = `${offsetTop}px`
  style.width = `${offsetWidth}px`
  style.height = `${offsetHeight}px`

  popDeckOut(cell, done)
}

function onCreateDeckClicked() {
  if (editing) return

  createNewDeck()
}
</script>

<template>
  <transition-group
    ref="grid"
    tag="div"
    data-testid="dashboard__decks"
    class="card-grid press-hold-guard relative w-full side-dock:w-[calc(100%+var(--content-padding))] side-dock:mr-[calc(var(--content-padding)*-1)] [--card-grid-gap-y:--spacing(8)]"
    :class="{ 'rearrange-no-select': editing }"
    :css="false"
    :move-class="reflowing ? 'transition-transform duration-200 ease-out' : undefined"
    @enter="popDeckIn"
    @leave="onDeckLeave"
  >
    <div
      v-for="(deck, index) in decks"
      :key="deck.client_key ?? deck.id"
      data-testid="deck-grid__item"
      :data-deck-id="deck.id"
      :class="{
        'z-30': index === reorder.dragging_index.value,
        'cursor-grabbing': index === reorder.dragging_index.value,
        'cursor-grab': editing && !deck.pending && index !== reorder.dragging_index.value
      }"
      @pointerdown="!deck.pending && reorder.onItemPointerdown(index, $event)"
    >
      <div
        :class="{ 'transition-transform duration-150 ease-out': reorder.shouldTransition(index) }"
        :style="{ transform: reorder.dragTransform(index) }"
      >
        <DeckGridItem
          :deck="deck"
          :locked="lockedIds.has(deck.id)"
          :pending="!!deck.pending"
          :rearranging="editing && !deck.pending"
          :dragging="index === reorder.dragging_index.value"
          :style="reorder.jiggleStyle(index)"
          @press="onDeckClicked(deck)"
          @rearrange="emit('rearrange')"
        />
      </div>
    </div>

    <div key="new-deck-card">
      <NewDeckCard :disabled="creating_deck || editing" @press="onCreateDeckClicked" />
    </div>
  </transition-group>
</template>

<style scoped>
/* A press-and-hold must never race the iOS text-selection / callout gesture.
   Suppress the callout everywhere, and selection on touch pointers the whole
   time — desktop keeps click-drag selection. Both inherit, so setting them on
   the container covers every card inside. */
.press-hold-guard {
  -webkit-touch-callout: none;
}

@media (pointer: coarse) {
  .press-hold-guard {
    -webkit-user-select: none;
    user-select: none;
  }
}

/* Rearrange also suppresses selection for mouse drags (desktop pickup). */
.rearrange-no-select {
  -webkit-user-select: none;
  user-select: none;
}
</style>
