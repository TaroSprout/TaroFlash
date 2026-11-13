<script setup lang="ts">
import OverlayLayer from '@/overlay/layer.vue'
import type { PlacementOption } from '@/overlay/types'
import UiPopover from '@/components/ui-kit/popover.vue'
import TermCard from './term-card.vue'

type TermSheetProps = {
  selection: TermSelection | null
  open: boolean
  targetLang: string
  // Decks already holding the open term, forwarded to the add-card control.
  existingDecks?: number[]
  // The reading surface. Clicks inside it are word selection's to settle, so the
  // desktop popover never counts them as outside clicks.
  anchorEl?: HTMLElement | null
}

const {
  selection,
  open,
  targetLang,
  existingDecks = [],
  anchorEl = null
} = defineProps<TermSheetProps>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'play-from-here'): void
}>()

const PLACEMENT: PlacementOption = {
  base: {
    anchor: () => selection?.rect,
    side: 'right-start',
    gap: 6,
    fallback_placements: ['left-start', 'bottom', 'top'],
    padding: 16,
    flip_cross_axis: false,
    fit_viewport: true
  },
  sheet_below: '208'
}

function openerEl() {
  return anchorEl ?? undefined
}

function passesThrough(target: Element) {
  return !!anchorEl?.contains(target)
}

function closeSheet() {
  emit('close')
}
</script>

<template>
  <overlay-layer
    :open="open && !!selection"
    weight="light"
    :placement="PLACEMENT"
    :opener="openerEl"
    :passes-through="passesThrough"
    @close="emit('close')"
  >
    <template #default="{ placement }">
      <ui-popover
        v-if="placement === 'anchored'"
        shadow="bevel-sm"
        station="float"
        :arrow_size="12"
        data-testid="term-sheet"
      >
        <div
          v-if="selection"
          data-testid="term-sheet__card"
          class="max-h-(--popover-available-height) w-110 overflow-y-auto rounded-7 bg-surface p-5"
        >
          <term-card
            :term="selection.term"
            :sentence="selection.sentence"
            :target_lang="targetLang"
            :existing_decks="existingDecks"
            @close="emit('close')"
            @play-from-here="emit('play-from-here')"
          />
        </div>
      </ui-popover>

      <div
        v-else-if="selection"
        data-station="float"
        data-testid="term-sheet__card"
        class="pointer-events-auto relative max-h-[85dvh] w-full overflow-y-auto rounded-t-7 bg-surface px-safe-(--dock-px) pt-(--dock-pt) pb-(--dock-pb) bevel-sheet [--dock-pb:calc(--spacing(2)+env(safe-area-inset-bottom))] [--dock-pt:1rem] [--dock-px:1.25rem]"
      >
        <term-card
          :term="selection.term"
          :sentence="selection.sentence"
          :target_lang="targetLang"
          :existing_decks="existingDecks"
          show_back
          @back="closeSheet"
          @close="closeSheet"
          @play-from-here="emit('play-from-here')"
        />
      </div>
    </template>
  </overlay-layer>
</template>
