<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'
import { dockSlideIn, dockSlideOut } from '@/utils/animations/dock-slide'
import { injectReaderLayout } from '../composables/reader-layout'
import { overlayTarget } from '@/layout-context/overlay-layers'
import { useLayer } from '@/composables/overlay/use-layer'
import type { CloseReason } from '@/stores/overlay-stack'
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

// Desktop anchors a popover to the selected word; mobile slides up a sheet.
// On desktop the popover draws the bevel round the card and its arrow as one shape.
const layout = injectReaderLayout()
const is_mobile = computed(() => layout.value.mode === 'phone')

const sheetCardRef = useTemplateRef('sheetCardRef')

const SHEET_CLOSES_ON: CloseReason[] = ['outside', 'esc', 'close']

const layer = useLayer({
  surface: sheetCardRef,
  opener: () => anchorEl ?? undefined,
  closes_on: SHEET_CLOSES_ON,
  onClose: onLayerClose
})

const wants_layer = computed(() => is_mobile.value && open && !!selection)

let reopen_after_close = false
let releasing = false

function onLayerClose() {
  if (releasing) {
    releasing = false
    return
  }

  if (reopen_after_close) return

  if (open) emit('close')
}

function syncLayer(
  [wants, is_open]: readonly boolean[],
  [was_wanted = false, was_open = false]: readonly (boolean | undefined)[] = []
) {
  if (!wants) {
    reopen_after_close = false

    if (is_open) {
      releasing = true
      layer.close('close')
    }

    return
  }

  if (!was_wanted) {
    if (is_open) reopen_after_close = true
    else layer.open()

    return
  }

  if (!was_open || is_open || !reopen_after_close) return

  reopen_after_close = false
  layer.open()
}

watch([wants_layer, layer.is_open], syncLayer, { immediate: true })

function onPopoverClose() {
  if (is_mobile.value) return

  emit('close')
}

function closeSheet() {
  layer.close('close')
}

function onBackdropPress() {
  layer.close('outside')
}

// The scrim fades while the sheet slides up from the bottom edge, as the mobile dock does.
function sheetParts(el: Element) {
  return {
    scrim: el.querySelector('[data-testid="term-sheet__backdrop"]'),
    card: el.querySelector('[data-testid="term-sheet__card"]')
  }
}

function sheetEnter(el: Element, done: () => void) {
  const { scrim, card } = sheetParts(el)

  if (!scrim || !card) return fadeEnter(el, done)

  fadeEnter(scrim, () => {})
  dockSlideIn(card, done)
}

function sheetLeave(el: Element, done: () => void) {
  const { scrim, card } = sheetParts(el)

  if (!scrim || !card) return fadeLeave(el, done)

  fadeLeave(scrim, () => {})
  dockSlideOut(card, done)
}
</script>

<template>
  <ui-popover
    v-if="!is_mobile"
    :open="open && !!selection"
    :anchor_rect="selection?.rect ?? null"
    :anchor_el="anchorEl"
    position="right-start"
    :gap="6"
    :fallback_placements="['left-start', 'bottom', 'top']"
    :padding="16"
    :flip_cross_axis="false"
    fit_viewport
    shadow="bevel-sm"
    station="float"
    :arrow_size="12"
    teleport
    data-testid="term-sheet"
    @close="onPopoverClose"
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

  <Teleport v-else defer :to="overlayTarget('popovers')">
    <transition :css="false" @enter="sheetEnter" @leave="sheetLeave">
      <div
        v-if="open && selection"
        data-testid="term-sheet"
        class="pointer-events-auto fixed inset-0 flex items-end justify-center"
        @pointerdown.self="onBackdropPress"
      >
        <div
          data-testid="term-sheet__backdrop"
          class="absolute inset-0 bg-black/10"
          @pointerdown.self="onBackdropPress"
        />

        <div
          ref="sheetCardRef"
          data-station="float"
          data-testid="term-sheet__card"
          class="relative max-h-[85dvh] w-full overflow-y-auto rounded-t-7 bg-surface px-safe-(--dock-px) pt-(--dock-pt) pb-(--dock-pb) bevel-sheet [--dock-pb:calc(--spacing(2)+env(safe-area-inset-bottom))] [--dock-pt:1rem] [--dock-px:1.25rem]"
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
      </div>
    </transition>
  </Teleport>
</template>
