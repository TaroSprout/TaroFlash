import { computed, ref, shallowRef, toValue, watch } from 'vue'
import type { SentenceWords } from '@/utils/transcript'
import {
  type BookGeometry,
  type ParagraphGeometry,
  type SentenceBand,
  type WordGeometry,
  stitchMeasuredWords
} from '@/utils/reader/measure'
import type { Book, BookMeasure, BookMeasureOptions } from './book-measure-types'
import { createGeometryCache } from './geometry-cache'
import { useMeasureScheduler } from './measure-scheduler'
import { contiguousRun } from '@/utils/reader/paragraph-run'

export type { BookMeasure, BookMeasureOptions }

/**
 * Measure the book on idle, a batch of paragraphs at a time rendered into the
 * hidden host and measured one by one, rippling outward from the reading position,
 * and cache each paragraph's geometry per layout key. The reading page can be laid
 * out the instant its own paragraph is measured, while the rest of the book fills
 * in behind playback; a layout already fully measured reloads from cache with no
 * re-measure. `words` stitches the contiguous run of
 * measured paragraphs around the anchor into one coordinate space for the fold.
 *
 * Geometry is cached by what a paragraph holds, not where it sits, so a paragraph
 * a change left alone is never measured twice. A new revision of the book is
 * measured behind the shown one and swapped in once every paragraph is in, so new
 * translations or readings land as one reflow, not an empty page.
 */
export function useBookMeasure(options: BookMeasureOptions): BookMeasure {
  const {
    measure_host,
    band_host,
    paragraphs,
    sentences,
    revision,
    width,
    layout_key,
    anchor_paragraph
  } = options

  const geometry_cache = createGeometryCache()

  function cacheKey(): string {
    return toValue(layout_key) ?? String(toValue(width))
  }

  function readInput(): Book {
    return {
      paragraphs: toValue(paragraphs),
      sentences: toValue(sentences) ?? [],
      revision: toValue(revision) ?? 0
    }
  }

  // The book the pages show, and its measured geometry by paragraph position.
  const shown = shallowRef<Book>(readInput())
  const measured = shallowRef<Map<number, ParagraphGeometry>>(new Map())
  // A newer revision measuring behind the shown book, and its geometry so far.
  const pending = shallowRef<Book | null>(null)
  const staged = shallowRef<Map<number, ParagraphGeometry>>(new Map())
  const gap = ref(0)

  const { batch, fillBatch, clearBatch, cancel, pump } = useMeasureScheduler({
    measure_host,
    width,
    anchor_paragraph,
    targetMap,
    targetTotal: () => target().paragraphs.length,
    measureParagraph: (host, position) => measureParagraph(host, cacheKey(), position),
    commitIfWhole
  })

  // The book being measured: the pending revision when there is one.
  function target(): Book {
    return pending.value ?? shown.value
  }

  function targetMap(): Map<number, ParagraphGeometry> {
    return pending.value ? staged.value : measured.value
  }

  function setTargetMap(map: Map<number, ParagraphGeometry>) {
    if (pending.value) staged.value = map
    else measured.value = map
  }

  const paragraph_count = computed(() => shown.value.paragraphs.length)
  const fully_measured = computed(
    () => paragraph_count.value > 0 && measured.value.size >= paragraph_count.value
  )

  // Band heights keyed by the first word of the sentence they translate — what the
  // fold asks for, word by word.
  const band_by_word = computed(() => {
    const map = new Map<number, number>()
    for (const geometry of measured.value.values()) {
      for (const band of geometry.bands) map.set(band.word_index, band.height)
    }
    return map
  })

  // The scheduler can only read a paragraph's rects once it's in the DOM.
  const render_paragraphs = computed(() => {
    const book = pending.value ?? shown.value
    const map = pending.value ? staged.value : measured.value

    if (toValue(width) <= 0 || map.size >= book.paragraphs.length) return []

    return [...batch.value]
      .sort((a, b) => a - b)
      .map((position) => book.paragraphs[position])
      .filter(Boolean)
  })

  const render_sentences = computed(() => (pending.value ?? shown.value).sentences)

  const words = computed(() => {
    const run = contiguousRun(measured.value, toValue(anchor_paragraph), paragraph_count.value)

    if (run.length === 0) return []

    const book: BookGeometry = { paragraphs: run, gap: gap.value }
    return stitchMeasuredWords(book)
  })

  function isWhole(book: Book, map: Map<number, ParagraphGeometry>): boolean {
    return map.size >= book.paragraphs.length
  }

  function fromCache(book: Book): Map<number, ParagraphGeometry> {
    return geometry_cache.fromCache(cacheKey(), book.paragraphs)
  }

  function prune() {
    const books = [shown.value, pending.value]
    geometry_cache.prune(books.flatMap((book) => book?.paragraphs ?? []))
  }

  function onInput() {
    const next = readInput()
    const refresh =
      next.revision !== shown.value.revision &&
      next.paragraphs.length > 0 &&
      measured.value.size > 0 &&
      toValue(width) > 0

    if (!refresh) {
      pending.value = null
      staged.value = new Map()
      shown.value = next
      prune()
      restart()
      return
    }

    cancel()
    pending.value = next
    staged.value = fromCache(next)
    prune()
    clearBatch()

    if (isWhole(next, staged.value)) return commit()

    fillBatch()
    pump()
  }

  function commitIfWhole(): boolean {
    if (!pending.value || !isWhole(pending.value, staged.value)) return false

    commit()
    return true
  }

  // Swap the fully measured pending revision in for the shown book.
  function commit() {
    const book = pending.value

    if (!book) return

    shown.value = book
    measured.value = staged.value
    pending.value = null
    staged.value = new Map()
    clearBatch()
    prune()
  }

  function restart() {
    cancel()

    // A new layout measures everything again anyway: take the newest book now.
    if (pending.value) {
      shown.value = pending.value
      pending.value = null
      staged.value = new Map()
    }

    const w = toValue(width)

    if (w <= 0 || paragraph_count.value === 0) {
      measured.value = new Map()
      gap.value = 0
      return
    }

    const key = cacheKey()
    measured.value = fromCache(shown.value)
    gap.value = geometry_cache.gapOf(key)
    clearBatch()

    if (fully_measured.value) return

    fillBatch()
    pump()
  }

  function measureParagraph(host: HTMLElement, key: string, position: number): boolean {
    const paragraph = target().paragraphs[position]

    if (!paragraph) return false

    const geometry = readParagraphGeometry(host, band_host.value, paragraph)

    if (!geometry) return false

    geometry_cache.remember(key, paragraph, geometry)

    if (gap.value === 0) seedGap(host, key)

    if (cacheKey() === key) {
      const next = new Map(targetMap())
      next.set(position, geometry)
      setTargetMap(next)
    }

    return true
  }

  function seedGap(host: HTMLElement, key: string) {
    const value = readGap(host)

    if (value === null) return

    gap.value = value
    geometry_cache.rememberGap(key, value)
  }

  // The band of the sentence starting at a word; 0 for a word no translated
  // sentence starts at.
  function bandHeightAt(word_index: number): number {
    return band_by_word.value.get(word_index) ?? 0
  }

  watch(readInput, onInput)
  watch([cacheKey, () => toValue(width)], restart)
  watch([measure_host, band_host], restart, { immediate: true })

  return {
    words,
    paragraphs: computed(() => shown.value.paragraphs),
    sentences: computed(() => shown.value.sentences),
    render_paragraphs,
    render_sentences,
    fully_measured,
    bandHeightAt
  }
}

function readParagraphGeometry(
  host: HTMLElement,
  band_host: HTMLElement | null,
  paragraph: SentenceWords
): ParagraphGeometry | null {
  const p_el = host.querySelector<HTMLElement>(`[data-paragraph="${paragraph.index}"]`)

  if (!p_el) return null

  const p_rect = p_el.getBoundingClientRect()

  return {
    paragraph_index: paragraph.index,
    height: p_rect.height,
    bands: readBands(band_host, paragraph.index),
    words: readWords(p_el, p_rect.top)
  }
}

function readBands(band_host: HTMLElement | null, paragraph_index: number): SentenceBand[] {
  const group = band_host?.querySelector<HTMLElement>(`[data-band-paragraph="${paragraph_index}"]`)

  if (!group) return []

  return [...group.querySelectorAll<HTMLElement>('[data-band-word]')].map((el) => ({
    word_index: Number(el.dataset.bandWord),
    height: el.offsetHeight
  }))
}

function readWords(paragraph_el: HTMLElement, paragraph_top: number): WordGeometry[] {
  const words: WordGeometry[] = []
  // A word sits inside its line's leading, but a page starts at the top of a line:
  // read each top as its line's, the first word's offset from the paragraph top.
  let lead: number | undefined

  for (const el of paragraph_el.querySelectorAll<HTMLElement>('[data-word-index]')) {
    const rect = el.getBoundingClientRect()
    lead ??= rect.top - paragraph_top
    words.push({
      index: Number(el.dataset.wordIndex),
      paragraph_index: Number(el.dataset.paragraphIndex),
      top: rect.top - paragraph_top - lead,
      bottom: rect.bottom - paragraph_top
    })
  }

  return words
}

function readGap(host: HTMLElement): number | null {
  const paragraphs = host.querySelectorAll<HTMLElement>('[data-paragraph]')

  if (paragraphs.length < 2) return null

  const first = paragraphs[0].getBoundingClientRect()
  const second = paragraphs[1].getBoundingClientRect()

  return Math.max(0, second.top - first.bottom)
}
