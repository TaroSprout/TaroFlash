<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  useTemplateRef,
  watch
} from 'vue'
import { useLessonReader, lessonReaderKey } from './composables/lesson-reader'
import { useReaderProgress } from './composables/reader-progress'
import { usePagination } from './composables/pagination'
import { usePageAudioSync } from './composables/reader-sync'
import { useResizeFreeze } from './composables/resize-freeze'
import { useMatchMedia } from '@/composables/ui/media-query'
import { useWordSelection, type WordRange } from '@/composables/audio-reader/word-selection'
import { isTwoPage, pageWidth, spreadCount, spreadOfPage } from '@/utils/reader/spread'
import { pageSlices } from '@/utils/reader/slices'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'
import BookMeasure from './book-measure.vue'
import PageStrip from './page-strip.vue'
import ReaderPage from './page.vue'
import ReaderControls from './controls.vue'
import ReaderSettings from './reader-settings.vue'
import ReaderSkeleton from './skeleton.vue'
import TranslationBand from './translation-band.vue'
import { useReaderType } from './composables/reader-look'
import type { SentenceWords } from '@/utils/transcript'
import TermSheet from './term-popover/term-sheet.vue'

type ReaderProps = {
  collectionId: string
  lessonId: string
}

const { collectionId, lessonId } = defineProps<ReaderProps>()

const PAGE_TOP = 'pt-8 sm:pt-20'
const RESERVE_CONTROLS = 'pb-[calc(var(--reader-controls-h)+var(--reader-feather))]'
const RIGHT_PAGE_X = 'pl-0 pr-5 sm:pr-14 lg:pr-20'
// Reserve the active band up to this fraction of the page — a runaway translation
// scrolls inside its band rather than eating the whole page.
const SPLIT_CAP_RATIO = 0.4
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
const frame_reduced = useTemplateRef<HTMLElement>('frame_reduced')
const frame_full = useTemplateRef<HTMLElement>('frame_full')
const measure = useTemplateRef<InstanceType<typeof BookMeasure>>('measure')
const strip = useTemplateRef<InstanceType<typeof PageStrip>>('strip')

const settings_open = ref(false)
// On desktop the controls show the settings as a popover; the sheet is mobile's.
const is_mobile = useMatchMedia('w<md')
const reduced_height = ref(0)
const full_height = ref(0)
const measure_width = ref(0)

let frame_ro: ResizeObserver | undefined

const { viewport_width, viewport_height, frozen } = useResizeFreeze({
  viewport,
  layers: () => [surface.value, dock.value],
  ready: () => resume_ready.value
})

const two_page = computed(() => isTwoPage(viewport_width.value))
const page_width = computed(() => pageWidth(viewport_width.value, two_page.value))
const split_cap = computed(() => Math.round(viewport_height.value * SPLIT_CAP_RATIO))

// The reading position drives both what gets measured first and where pages
// assemble from: the resume/active word, and its paragraph's slot in the list.
// The anchor holds still while the reading word stays on a laid-out page, and moves
// only when it lands off one (resume, a seek past what's measured, a re-measure):
// tracking every word would start a fresh page at each word as it plays.
const anchor_word = ref(0)
const anchor_paragraph = computed(() => {
  const position = paragraphs.value.findIndex((p) =>
    p.words.some((w) => w.index === anchor_word.value)
  )
  return position < 0 ? 0 : position
})

// Two-page primary keeps only its outer margin (the gutter runs to the spine); a
// single page is symmetric. Frames measure at the primary column so the wrap
// width matches what the rendered page lays words out in.
const primary_x = computed(() =>
  two_page.value ? 'pl-5 pr-0 sm:pl-14 lg:pl-20' : 'px-5 sm:px-14 lg:px-20'
)
const primary_page_class = computed(() => `${PAGE_TOP} pb-(--reader-controls-h) ${primary_x.value}`)
const frame_reduced_class = computed(() => `${PAGE_TOP} ${RESERVE_CONTROLS} ${primary_x.value}`)
const frame_full_class = computed(() => `${PAGE_TOP} ${primary_x.value}`)

const { pages, page_count, anchor_page, pageFootprints, pageIndexOfWord } = usePagination({
  words: () => measure.value?.words ?? [],
  anchor_word: () => anchor_word.value,
  bandHeightOf: (paragraph_index) => measure.value?.bandHeightOf(paragraph_index) ?? 0,
  split_mode: true,
  two_page: () => two_page.value,
  reduced_height: () => reduced_height.value,
  full_height: () => full_height.value,
  split_cap: () => split_cap.value
})

// Only a move of the reading word re-anchors: a resume or a seek onto a page not
// laid out. A re-measure empties the pages without moving it, and anchors on the
// page on screen instead (holdShownPage).
watch(
  active_word,
  (word) => {
    if (word < 0 || isLaidOut(word)) return
    anchor_word.value = word
  },
  { immediate: true }
)

function isLaidOut(word: number) {
  return pages.value.some(
    (page) => !page.empty && word >= page.word_start_index && word <= page.word_end_index
  )
}

const { desired_spread, onTurn } = usePageAudioSync({
  is_playing: () => player.is_playing.value,
  active_word: () => active_word.value,
  at_rest: () => strip.value?.at_rest ?? true,
  spreadOfWord,
  firstWordOfSpread,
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

const spread_count = computed(() => spreadCount(page_count.value, two_page.value))

// Where the resume spread sits in the strip. It starts at 0 and climbs as earlier
// pages measure in behind it; the strip compensates its scroll by the same climb.
const anchor_spread = computed(() => spreadOfPage(anchor_page.value, two_page.value))

// The measure caches what it measured per width, so a new text size remounts it.
const reader_type = useReaderType()
const measure_key = computed(() => reader_type.value.text)

// A phone keeps a tighter gap above its controls, and stacks the times under the track.
const reader_style = computed(
  () => `--reader-controls-h: 3.5rem; --reader-feather: ${is_mobile.value ? '1.25rem' : '3.5rem'}`
)

const sentence_of_word = computed(() => {
  const map = new Map<number, SentenceWords>()
  for (const sentence of sentences.value) {
    for (const word of sentence.words) map.set(word.index, sentence)
  }
  return map
})

// Each primary page carries its own band, so a page slides in with its translation
// already showing.
function bandOfPage(page_index: number) {
  const footprint = pageFootprints.value[page_index] ?? 0
  const page = pages.value[page_index]
  if (!page || page.empty || footprint <= 0) return null

  return { height: footprint, translation: sentenceOfPage(page_index)?.translation ?? null }
}

// The sentence a page's band translates: the playing one while it is on the page's
// spread, otherwise the one the page opens on. Only a sentence that starts on the
// page counts, so the band never translates text a page back: a sentence carried
// over shows the next one's.
function sentenceOfPage(page_index: number): SentenceWords | null {
  const page = pages.value[page_index]
  const playing = onSpread(page_index, active_word.value)
    ? (sentence_of_word.value.get(active_word.value) ?? null)
    : null

  const startsHere = (s: SentenceWords) => (s.words[0]?.index ?? -1) >= page.word_start_index
  if (playing && startsHere(playing)) return playing

  const opening = sentence_of_word.value.get(page.word_start_index)
  if (opening && startsHere(opening)) return opening
  const next = opening ? sentences.value[opening.index + 1] : undefined
  const next_start = next?.words[0]?.index ?? Infinity
  return next && next_start <= page.word_end_index ? next : null
}

function onSpread(page_index: number, word: number) {
  if (word < 0) return false
  const last = two_page.value ? page_index + 1 : page_index
  return pages.value
    .slice(page_index, last + 1)
    .some((page) => !page.empty && word >= page.word_start_index && word <= page.word_end_index)
}

const book_last_word = computed(() => paragraphs.value.at(-1)?.words.at(-1)?.index ?? -1)

// The resume spread is ready once its pages are closed: a later page exists, or the
// measured run reaches the book's end. The last page of the run is still growing
// as paragraphs measure in, and revealing it would show it fill in line by line.
const resume_ready = computed(() => {
  if (!isLaidOut(anchor_word.value)) return false

  const spread_end = anchor_page.value + (two_page.value ? 1 : 0)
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

onMounted(() => {
  frame_ro = new ResizeObserver(onFrameResize)
  if (frame_reduced.value) frame_ro.observe(frame_reduced.value)
  if (frame_full.value) frame_ro.observe(frame_full.value)
})

onBeforeUnmount(() => frame_ro?.disconnect())

function onFrameResize() {
  if (frozen.value) return
  measureFrames()
}

async function reflowFrames() {
  await nextTick()
  measureFrames()
}

function measureFrames() {
  // Read the shown page before any height changes, which re-folds the old words.
  const width = frame_full.value?.clientWidth
  if (width !== undefined && width !== measure_width.value) holdShownPage()

  if (frame_reduced.value) reduced_height.value = frame_reduced.value.clientHeight

  if (!frame_full.value || width === undefined) return
  full_height.value = frame_full.value.clientHeight
  measure_width.value = width
}

// The first word of the spread on screen when a resize began, read while its pages
// still stand: by the time the new width lands, the old words have re-folded.
let shown_at_freeze: number | undefined

watch(
  frozen,
  (now_frozen) => {
    if (now_frozen) shown_at_freeze = firstWordOfSpread(shownSpread())
  },
  { flush: 'sync' }
)

// Before a new width clears the layout, anchor on the page that was on screen.
function holdShownPage() {
  const word = shown_at_freeze ?? firstWordOfSpread(shownSpread())
  shown_at_freeze = undefined
  if (word !== undefined) anchor_word.value = word
}

// True from a swipe until the strip has rested for STRIP_STILL_MS: one swipe can
// rest between turns, and a paragraph measured then renumbers the spreads under it.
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

function shownSpread() {
  return strip.value?.displayed_spread ?? desired_spread.value
}

function spreadOfWord(word_index: number): number {
  if (word_index < 0) return desired_spread.value

  const page_index = pageIndexOfWord(word_index)
  if (page_index < 0) return desired_spread.value

  return spreadOfPage(page_index, two_page.value)
}

function firstWordOfSpread(spread: number): number | undefined {
  const page_index = two_page.value ? spread * 2 : spread

  const primary = pages.value[page_index]
  if (primary && !primary.empty) return primary.word_start_index

  const secondary = pages.value[page_index + 1]
  return secondary && !secondary.empty ? secondary.word_start_index : undefined
}

function slicesForPage(page_index: number) {
  const page = pages.value[page_index]
  if (!page || page.empty) return []
  return pageSlices(paragraphs.value, page.word_start_index, page.word_end_index)
}

function matchRangeAt(index: number): WordRange | null {
  const match = matches.value.get(index)
  return match ? { lo: match.lo, hi: match.hi } : null
}

watch([viewport_width, viewport_height], reflowFrames)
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
      <div
        aria-hidden="true"
        data-testid="reader__frame-reduced"
        class="pointer-events-none invisible absolute inset-y-0 left-0 flex flex-col"
        :class="frame_reduced_class"
        :style="{ width: `${page_width}px` }"
      >
        <div ref="frame_reduced" class="min-h-0 flex-1"></div>
      </div>

      <div
        aria-hidden="true"
        data-testid="reader__frame-full"
        class="pointer-events-none invisible absolute inset-y-0 left-0 flex flex-col"
        :class="frame_full_class"
        :style="{ width: `${page_width}px` }"
      >
        <div ref="frame_full" data-testid="reader__frame-full-inner" class="min-h-0 flex-1"></div>
      </div>

      <book-measure
        :key="measure_key"
        ref="measure"
        :paragraphs="paragraphs"
        :sentences="sentences"
        :width="measure_width"
        :anchor-paragraph="anchor_paragraph"
        :paused="strip_moving"
      />

      <div ref="surface" data-testid="reader__surface" class="absolute inset-0">
        <page-strip
          ref="strip"
          :page-count="page_count"
          :two-page="two_page"
          :viewport-width="viewport_width"
          :spread="desired_spread"
          :anchor-spread="anchor_spread"
          :ready="resume_ready"
          @turn="onTurn"
        >
          <template #default="{ pageIndex, primary }">
            <div
              v-if="primary"
              data-testid="reader__primary-page"
              class="flex h-full flex-col"
              :class="primary_page_class"
            >
              <reader-page class="min-h-0 flex-1" :slices="slicesForPage(pageIndex)" />
              <translation-band
                v-if="bandOfPage(pageIndex)"
                class="mb-(--reader-feather)"
                v-bind="bandOfPage(pageIndex)!"
              />
            </div>
            <div v-else class="h-full" :class="`${PAGE_TOP} ${RIGHT_PAGE_X}`">
              <reader-page :slices="slicesForPage(pageIndex)" />
            </div>
          </template>
        </page-strip>
      </div>

      <div
        ref="dock"
        data-testid="reader__dock"
        class="absolute bottom-0 left-0 z-20 flex flex-col"
        :class="primary_x"
        :style="{ width: `${page_width}px` }"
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
