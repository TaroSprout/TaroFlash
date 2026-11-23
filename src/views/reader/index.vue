<script setup lang="ts">
import { computed, nextTick, provide, ref, useTemplateRef, watch } from 'vue'
import { useLessonReader, lessonReaderKey } from './composables/lesson-reader'
import { useReaderProgress } from './composables/reader-progress'
import { useReaderBook } from './composables/reader-book'
import { usePageAudioSync } from './composables/reader-sync'
import { useReaderFrame } from './composables/reader-frame'
import { useReaderPhase } from './composables/reader-phase'
import { useWordSelection, type WordRange } from '@/composables/audio-reader'
import { dockStyle, paddingStyle, READER_FRAME_CLASS, readerVars } from '@/utils/reader/layout'
import { fadeLeave } from '@/utils/animations/fade'
import BookMeasure from './book-measure.vue'
import PageStrip from './page-strip.vue'
import ReaderPage from './page.vue'
import ReaderDock from './dock.vue'
import SettingsSheet from './settings-sheet.vue'
import ReaderSkeleton from './skeleton.vue'
import TermSheet from './term-popover/term-sheet.vue'

type ReaderProps = {
  collectionId: string
  lessonId: string
}

const { collectionId, lessonId } = defineProps<ReaderProps>()

const reader = useLessonReader(() => Number(lessonId))
provide(lessonReaderKey, reader)

const {
  lesson,
  sentences,
  paragraphs,
  revision,
  matches,
  audio_url,
  active_word,
  selection,
  popover_open,
  target_lang,
  selected_term_decks,
  openTerm,
  closeTerm,
  playFromHere,
  seekToWord,
  player
} = reader

const { restored } = useReaderProgress(
  () => Number(collectionId),
  () => Number(lessonId),
  player
)

const viewport = useTemplateRef<HTMLElement>('viewport')
const surface = useTemplateRef<HTMLElement>('surface')
const dock = useTemplateRef<HTMLElement>('dock')
const measure = useTemplateRef<InstanceType<typeof BookMeasure>>('measure')
const strip = useTemplateRef<InstanceType<typeof PageStrip>>('strip')

const settings_open = ref(false)
const reduced_height = ref(0)
const full_height = ref(0)
const measure_width = ref(0)
// What the measure is cached under: the layout it measures at.
const measure_key = ref('')

const { viewport_width, stage, layout } = useReaderFrame({
  viewport,
  layers: () => [surface.value, dock.value],
  phase: () => phase.value
})

const {
  locator,
  moveTo,
  paragraphs: shown_paragraphs,
  anchor_paragraph,
  page_count,
  pageFootprints,
  spread_keys,
  spreadKeyOf,
  laid_out,
  pinned_band,
  slicesForPage
} = useReaderBook({
  measured: () => measure.value,
  paragraphs,
  sentences,
  active_word: () => active_word.value,
  turn_destination: () => strip.value?.destination,
  two_page: () => layout.value.two_page,
  reduced_height: () => reduced_height.value,
  full_height: () => full_height.value,
  band_max: () => layout.value.band_max
})

const phase = useReaderPhase({
  loaded: () => !!lesson.value && restored.value,
  laid_out,
  resize: () => stage.value,
  moving: () => !(strip.value?.at_rest ?? true)
})

const { onTurn } = usePageAudioSync({
  is_playing: () => player.is_playing.value,
  active_word: () => active_word.value,
  phase: () => phase.value,
  spreadKeyOf,
  locate: moveTo,
  seekToWord
})

const selectionApi = useWordSelection({
  content: viewport,
  active_word: () => active_word.value,
  paragraphs: () => shown_paragraphs.value,
  onSelect: openTerm,
  onDismiss: closeTerm,
  popover_open: () => popover_open.value,
  matchRangeAt
})

const is_mobile = computed(() => layout.value.mode === 'phone')

const primary_pad = computed(() => layout.value.primary_padding)
const secondary_page_style = computed(() => paddingStyle(layout.value.secondary_padding))
const dock_style = computed(() => dockStyle(layout.value))

const show_skeleton = computed(() => phase.value === 'loading')

const reader_style = computed(() => readerVars(layout.value))

function primaryPageStyle(page_index: number) {
  const footprint = pageFootprints.value[page_index] ?? 0
  const bottom = `calc(var(--reader-controls-h) + var(--reader-controls-foot) + var(--reader-feather) + ${footprint}px)`

  return paddingStyle(primary_pad.value, bottom)
}

// A press on the page while the desktop settings popover is open closes it, and only
// that. Word selection swallows clicks inside the page, so the popover's own
// outside-click check never sees them.
function onViewportPointerDown(event: PointerEvent) {
  if (settings_open.value && !is_mobile.value) {
    settings_open.value = false
    return
  }

  selectionApi.onPointerDown(event)
}

async function reflowLayout() {
  await nextTick()
  applyLayout()
}

function applyLayout() {
  const width = layout.value.measure_width
  reduced_height.value = layout.value.reduced_height
  full_height.value = layout.value.full_height
  measure_width.value = width
  measure_key.value = layout.value.key
}

function matchRangeAt(index: number): WordRange | null {
  const match = matches.value.get(index)
  return match ? { lo: match.lo, hi: match.hi } : null
}

watch(
  () => phase.value === 'turning',
  (turning) => {
    if (turning && popover_open.value) closeTerm()
  }
)

watch(layout, reflowLayout, { immediate: true })
</script>

<template>
  <section
    ref="reader-column"
    data-testid="reader"
    data-column="reader"
    class="relative"
    :class="READER_FRAME_CLASS"
    :style="reader_style"
  >
    <div
      ref="viewport"
      data-testid="reader__viewport"
      class="relative min-h-0 flex-1 overflow-hidden"
      @pointerdown="onViewportPointerDown"
      @pointermove="selectionApi.onPointerMove"
      @pointerup="selectionApi.onPointerUp"
      @pointerleave="selectionApi.onPointerLeave"
      @pointercancel="selectionApi.onPointerCancel"
    >
      <book-measure
        ref="measure"
        :paragraphs="paragraphs"
        :sentences="sentences"
        :revision="revision"
        :width="measure_width"
        :layout-key="measure_key"
        :anchor-paragraph="anchor_paragraph"
      />

      <div ref="surface" data-testid="reader__surface" class="absolute inset-0">
        <page-strip
          ref="strip"
          :page-count="page_count"
          :two-page="layout.two_page"
          :viewport-width="viewport_width"
          :spread-keys="spread_keys"
          :position="locator"
          :phase="phase"
          @turn="onTurn"
        >
          <template #default="{ pageIndex, primary }">
            <div
              v-if="primary"
              data-testid="reader__primary-page"
              class="flex h-full flex-col"
              :style="primaryPageStyle(pageIndex)"
            >
              <reader-page class="min-h-0 flex-1" :slices="slicesForPage(pageIndex)" />
            </div>
            <div v-else class="h-full" :style="secondary_page_style">
              <reader-page :slices="slicesForPage(pageIndex)" />
            </div>
          </template>
        </page-strip>
      </div>

      <div
        ref="dock"
        data-testid="reader__dock"
        class="pointer-events-none absolute bottom-0 left-0 z-20 flex flex-col"
        :style="dock_style"
      >
        <reader-dock
          :player="player"
          :band="pinned_band"
          :settings-open="settings_open"
          :scrubber-layout="layout.scrubber"
          :controls="layout.controls"
          @open-settings="settings_open = true"
          @close-settings="settings_open = false"
        />
      </div>
    </div>

    <transition :css="false" @leave="fadeLeave">
      <reader-skeleton
        v-if="show_skeleton"
        data-testid="reader__skeleton"
        class="absolute inset-0 z-30"
      />
    </transition>

    <term-sheet
      :selection="selection"
      :open="popover_open"
      :target-lang="target_lang"
      :existing-decks="selected_term_decks"
      :anchor-el="viewport"
      @close="closeTerm"
      @play-from-here="playFromHere"
    />

    <settings-sheet
      :open="settings_open && is_mobile"
      :player="player"
      @close="settings_open = false"
    />

    <audio ref="audio" data-testid="reader__audio" :src="audio_url ?? undefined" class="hidden" />
  </section>
</template>
