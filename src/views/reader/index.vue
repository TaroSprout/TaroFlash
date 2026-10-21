<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, useTemplateRef, watch } from 'vue'
import { useLessonReader, lessonReaderKey } from './composables/lesson-reader'
import { useReaderProgress } from './composables/reader-progress'
import { usePagination } from './composables/pagination'
import { usePageAudioSync } from './composables/reader-sync'
import { useReaderLocator } from './composables/reader-locator'
import { useResizeFreeze } from './composables/resize-freeze'
import { useReaderLayout } from './composables/reader-layout'
import { useWordSelection, type WordRange } from '@/composables/audio-reader/word-selection'
import { spreadOfPage } from '@/utils/reader/spread'
import { paddingStyle } from '@/utils/reader/layout'
import { pageSlices } from '@/utils/reader/slices'
import { pageBandSentence, sentenceOfWordMap } from '@/utils/reader/band'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'
import BookMeasure from './book-measure.vue'
import PageStrip from './page-strip.vue'
import ReaderPage from './page.vue'
import ReaderControls from './controls.vue'
import ReaderSettings from './reader-settings.vue'
import ReaderSkeleton from './skeleton.vue'
import TranslationBand from './translation-band.vue'
import type { SentenceWords } from '@/utils/transcript'
import TermSheet from './term-popover/term-sheet.vue'

type ReaderProps = {
  collectionId: string
  lessonId: string
}

const { collectionId, lessonId } = defineProps<ReaderProps>()

const STRIP_STILL_MS = 400

const collection_id = computed(() => Number(collectionId))
const lesson_id = computed(() => Number(lessonId))

const reader = useLessonReader(lesson_id)
provide(lessonReaderKey, reader)

const {
  lesson,
  sentences,
  paragraphs,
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

const { restored } = useReaderProgress(collection_id, lesson_id, player)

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

const { viewport_width, viewport_height, frozen } = useResizeFreeze({
  viewport,
  layers: () => [surface.value, dock.value],
  ready: () => resume_ready.value
})

const layout = useReaderLayout({ width: viewport_width, height: viewport_height })
// On desktop the controls show the settings as a popover; the sheet is mobile's.
const is_mobile = computed(() => layout.value.mode === 'phone')
const two_page = computed(() => layout.value.two_page)
const page_width = computed(() => layout.value.page_width)
const split_cap = computed(() => layout.value.band_cap)

// The reading position drives what gets measured first, and the fold anchor it
// derives is where pages assemble from.
const { locator, fold_anchor, moveTo } = useReaderLocator({
  spreadKeyOf: (word) => spreadKeyOf(word)
})
const anchor_paragraph = computed(() => {
  const position = paragraphs.value.findIndex((p) => p.words.some((w) => w.index === locator.value))
  return position < 0 ? 0 : position
})

const primary_pad = computed(() => layout.value.primary_padding)
const primary_page_style = computed(() =>
  paddingStyle(primary_pad.value, 'var(--reader-controls-h)')
)
const secondary_page_style = computed(() => paddingStyle(layout.value.secondary_padding))
const dock_style = computed(() => ({
  width: `${page_width.value}px`,
  paddingLeft: `${primary_pad.value.left}px`,
  paddingRight: `${primary_pad.value.right}px`
}))

const { pages, page_count, pageFootprints, spread_keys, pageIndexOfWord, spreadKeyOf } =
  usePagination({
    words: () => measure.value?.words ?? [],
    anchor_word: () => fold_anchor.value,
    bandHeightOf: (paragraph_index) => measure.value?.bandHeightOf(paragraph_index) ?? 0,
    split_mode: true,
    two_page: () => two_page.value,
    reduced_height: () => reduced_height.value,
    full_height: () => full_height.value,
    split_cap: () => split_cap.value
  })

function isLaidOut(word: number) {
  return pages.value.some(
    (page) => !page.empty && word >= page.word_start_index && word <= page.word_end_index
  )
}

const { onTurn } = usePageAudioSync({
  is_playing: () => player.is_playing.value,
  active_word: () => active_word.value,
  at_rest: () => strip.value?.at_rest ?? true,
  spreadKeyOf,
  locate: moveTo,
  seekToWord
})

const selectionApi = useWordSelection({
  content: viewport,
  active_word: () => active_word.value,
  paragraphs: () => paragraphs.value,
  onSelect: openTerm,
  onDismiss: closeTerm,
  popover_open: () => popover_open.value,
  matchRangeAt
})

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

// Swiping to another page leaves the word behind, so its popover closes as soon as
// the strip starts to move.
watch(
  () => strip.value?.at_rest ?? true,
  (at_rest) => {
    if (!at_rest && popover_open.value) closeTerm()
  }
)

// A phone keeps a tighter gap above its controls, and stacks the times under the track.
const reader_style = computed(
  () =>
    `--reader-controls-h: ${layout.value.controls_h}px; --reader-feather: ${layout.value.feather}px`
)

const sentence_of_word = computed(() => sentenceOfWordMap(sentences.value))

// Each primary page carries its own band, so a page slides in with its translation
// already showing.
function bandOfPage(page_index: number) {
  const footprint = pageFootprints.value[page_index] ?? 0
  const page = pages.value[page_index]
  if (!page || page.empty || footprint <= 0) return null

  return { height: footprint, translation: sentenceOfPage(page_index)?.translation ?? null }
}

// The sentence a page's band translates (see pageBandSentence), the playing one
// counting only while it is on the page's spread.
function sentenceOfPage(page_index: number): SentenceWords | null {
  const playing = onSpread(page_index, active_word.value)
    ? (sentence_of_word.value.get(active_word.value) ?? null)
    : null
  return pageBandSentence(pages.value[page_index], playing, sentences.value, sentence_of_word.value)
}

function onSpread(page_index: number, word: number) {
  if (word < 0) return false
  const last = two_page.value ? page_index + 1 : page_index
  return pages.value
    .slice(page_index, last + 1)
    .some((page) => !page.empty && word >= page.word_start_index && word <= page.word_end_index)
}

const book_last_word = computed(() => paragraphs.value.at(-1)?.words.at(-1)?.index ?? -1)

// The locator's spread is ready once its pages are closed: a later page exists, or the
// measured run reaches the book's end. The last page of the run is still growing
// as paragraphs measure in, and revealing it would show it fill in line by line.
// The fold anchor must be laid out too: a re-measure can anchor a paragraph behind
// the locator, and its page would reflow when that paragraph measures in.
const resume_ready = computed(() => {
  if (!isLaidOut(locator.value) || !isLaidOut(fold_anchor.value)) return false

  const page = pageIndexOfWord(locator.value)
  const spread_end = two_page.value ? spreadOfPage(page, true) * 2 + 1 : page
  if (spread_end < page_count.value - 1) return true

  const measured = measure.value?.words ?? []
  return measured.at(-1)?.index === book_last_word.value
})

// Veil the reader until the lesson is in, its resume point applied, and the resume
// page laid out — so the reveal shows a finished page, not a reflow. A resize hides
// its re-layout under its own snapshot instead.
const show_skeleton = computed(
  () => !frozen.value && (!lesson.value || !restored.value || !resume_ready.value)
)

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

// True from a swipe until the strip has rested for STRIP_STILL_MS: one swipe can
// rest between turns, and a paragraph measured then grows the track ahead of the
// shown spread, moving the scroll offset under the swipe.
const strip_moving = ref(false)
let still_timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => !!strip.value?.snapping || strip.value?.at_rest === false,
  (moving) => {
    clearTimeout(still_timer)
    if (moving) strip_moving.value = true
    else still_timer = setTimeout(() => (strip_moving.value = false), STRIP_STILL_MS)
  },
  { flush: 'sync' }
)

onBeforeUnmount(() => clearTimeout(still_timer))

function slicesForPage(page_index: number) {
  const page = pages.value[page_index]
  if (!page || page.empty) return []
  return pageSlices(paragraphs.value, page.word_start_index, page.word_end_index)
}

function matchRangeAt(index: number): WordRange | null {
  const match = matches.value.get(index)
  return match ? { lo: match.lo, hi: match.hi } : null
}

watch(layout, reflowLayout, { immediate: true })
</script>

<template>
  <section
    data-testid="reader"
    class="relative flex h-[calc(100dvh-var(--nav-height))] w-full flex-col overflow-hidden bg-surface px-(--page-px) pb-4"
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
        :width="measure_width"
        :layout-key="measure_key"
        :anchor-paragraph="anchor_paragraph"
        :paused="strip_moving"
      />

      <div ref="surface" data-testid="reader__surface" class="absolute inset-0">
        <page-strip
          ref="strip"
          :page-count="page_count"
          :two-page="two_page"
          :viewport-width="viewport_width"
          :spread-keys="spread_keys"
          :position="locator"
          :ready="resume_ready"
          @turn="onTurn"
        >
          <template #default="{ pageIndex, primary }">
            <div
              v-if="primary"
              data-testid="reader__primary-page"
              class="flex h-full flex-col"
              :style="primary_page_style"
            >
              <reader-page class="min-h-0 flex-1" :slices="slicesForPage(pageIndex)" />
              <translation-band
                v-if="bandOfPage(pageIndex)"
                class="mb-(--reader-feather)"
                v-bind="bandOfPage(pageIndex)!"
              />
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
        class="absolute bottom-0 left-0 z-20 flex flex-col"
        :style="dock_style"
      >
        <div
          aria-hidden="true"
          class="reader-dock-surface absolute inset-y-0 left-0 -z-10 bg-surface"
          :style="{ right: 'calc(var(--reader-feather) * -1)' }"
        />

        <div data-testid="reader__controls" class="flex h-(--reader-controls-h) items-center">
          <reader-controls
            :player="player"
            :scrubber-layout="is_mobile ? 'stacked' : 'inline'"
            :settings-open="settings_open"
            @open-settings="settings_open = true"
            @close-settings="settings_open = false"
          />
        </div>
      </div>

      <transition :css="false" @leave="fadeLeave">
        <reader-skeleton
          v-if="show_skeleton"
          data-testid="reader__skeleton"
          class="absolute inset-0 z-30 bg-surface"
        />
      </transition>
    </div>

    <term-sheet
      :selection="selection"
      :open="popover_open"
      :target-lang="target_lang"
      :existing-decks="selected_term_decks"
      :anchor-el="viewport"
      @close="closeTerm"
      @play-from-here="playFromHere"
    />

    <transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <div
        v-if="settings_open && is_mobile"
        data-testid="reader__settings"
        class="fixed inset-0 z-40 flex items-end justify-center sm:items-center"
      >
        <div class="absolute inset-0 bg-ink/20" @pointerdown.self="settings_open = false" />
        <div
          data-station="float"
          class="relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-7 bg-surface px-(--dock-px) pt-(--dock-pt) shadow-lg ring-1 ring-line sm:rounded-7"
        >
          <reader-settings :player="player" @close="settings_open = false" />
        </div>
      </div>
    </transition>

    <audio ref="audio" data-testid="reader__audio" :src="audio_url ?? undefined" class="hidden" />
  </section>
</template>

<style scoped>
/**
 * Sits behind the controls only, so the bands riding on the pages stay clear of it,
 * and hides a right-hand page's text as it slides under the controls. Its top fade
 * is short enough to stay inside the controls' height.
 *
 * Feathers into an L-shaped fade by intersecting two gradient masks — WebKit has no
 * `mask-composite: intersect`, so `-webkit-mask-composite: source-in` is its spelling of the same
 * operation. Keep both properties; collapsing to one keyword breaks the feather on Safari.
 */
.reader-dock-surface {
  -webkit-mask-image:
    linear-gradient(to bottom, transparent, #000 1rem),
    linear-gradient(to left, transparent, #000 var(--reader-feather));
  -webkit-mask-composite: source-in;
  mask-image:
    linear-gradient(to bottom, transparent, #000 1rem),
    linear-gradient(to left, transparent, #000 var(--reader-feather));
  mask-composite: intersect;
}
</style>
