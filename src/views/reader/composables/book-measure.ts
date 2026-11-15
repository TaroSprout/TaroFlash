import { computed, onBeforeUnmount, ref, shallowRef, toValue, watch } from 'vue'
import type { ComputedRef, MaybeRefOrGetter, ShallowRef } from 'vue'
import type { SentenceWords } from '@/utils/transcript'
import type { MeasuredWord } from '@/utils/reader/pagination'
import type {
  BookGeometry,
  ParagraphGeometry,
  SentenceBand,
  WordGeometry
} from '@/utils/reader/measure'
import { stitchMeasuredWords } from '@/utils/reader/measure'

export type BookMeasureOptions = {
  measure_host: Readonly<ShallowRef<HTMLElement | null>>
  band_host: Readonly<ShallowRef<HTMLElement | null>>
  paragraphs: MaybeRefOrGetter<SentenceWords[]>
  // The sentences the paragraphs fold, whose translations size the bands.
  sentences?: MaybeRefOrGetter<SentenceWords[]>
  // Bumped when the lesson's content changes under the reader (a refetch landed new
  // translations, readings or paragraph scores). Such a change is measured behind
  // the shown book and swapped in once whole, so the page on screen never empties.
  revision?: MaybeRefOrGetter<number>
  width: MaybeRefOrGetter<number>
  // Names everything that changes how a paragraph wraps at this width — the layout's
  // key. A measure is cached per key; without one, per width.
  layout_key?: MaybeRefOrGetter<string | undefined>
  // A position in the shown paragraphs.
  anchor_paragraph: MaybeRefOrGetter<number>
}

export type BookMeasure = {
  words: ComputedRef<MeasuredWord[]>
  // The book the measure describes: what the pages lay out and render.
  paragraphs: ComputedRef<SentenceWords[]>
  sentences: ComputedRef<SentenceWords[]>
  // What the hidden host renders to measure, and the sentences its bands translate.
  render_paragraphs: ComputedRef<SentenceWords[]>
  render_sentences: ComputedRef<SentenceWords[]>
  fully_measured: ComputedRef<boolean>
  bandHeightAt: (word_index: number) => number
}

type Book = {
  paragraphs: SentenceWords[]
  sentences: SentenceWords[]
  revision: number
}

type IdleDeadline = { timeRemaining: () => number }

const MIN_SLICE_MS = 3
// Paragraphs put in the hidden host at once. Rendering a whole book there in one go
// freezes the page for as long as it takes to lay out every word.
const RENDER_BATCH = 12

function scheduleIdle(run: (deadline: IdleDeadline) => void): () => void {
  const ric = (globalThis as { requestIdleCallback?: typeof requestIdleCallback })
    .requestIdleCallback

  if (ric) {
    const handle = ric(run, { timeout: 500 })
    const cic = (globalThis as { cancelIdleCallback?: typeof cancelIdleCallback })
      .cancelIdleCallback
    return () => cic?.(handle)
  }

  const timer = setTimeout(() => run({ timeRemaining: () => MIN_SLICE_MS }), 16)
  return () => clearTimeout(timer)
}

const signatures = new WeakMap<SentenceWords, string>()

/**
 * Everything about a paragraph that changes its measured geometry: its position,
 * its words with their displays and readings, and the translation its bands show.
 * Two paragraphs with one signature measure the same at one layout.
 */
function signatureOf(paragraph: SentenceWords): string {
  let signature = signatures.get(paragraph)
  if (signature === undefined) {
    const words = paragraph.words
      .map((word) => `${word.index}\u0001${word.display}\u0001${word.reading ?? ''}`)
      .join('\u0002')
    signature = `${paragraph.index}\u0003${paragraph.translation ?? ''}\u0003${words}`
    signatures.set(paragraph, signature)
  }
  return signature
}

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

  const cache = new Map<string, Map<string, ParagraphGeometry>>()
  const gap_cache = new Map<string, number>()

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
  // The array positions rendered into the hidden host for measuring now.
  const batch = shallowRef<number[]>([])
  const gap = ref(0)

  let alive = true
  let cancel: (() => void) | undefined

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
    const run = contiguousRun()

    if (run.length === 0) return []

    const book: BookGeometry = { paragraphs: run, gap: gap.value }
    return stitchMeasuredWords(book)
  })

  onBeforeUnmount(() => {
    alive = false
    cancel?.()
  })

  // The maximal block of already-measured paragraphs whose indices are contiguous
  // and contain the anchor — the only run whose stitched coordinates are sound.
  function contiguousRun(): ParagraphGeometry[] {
    const map = measured.value

    if (map.size === 0) return []

    const anchor = nearestMeasured()

    if (anchor === null) return []

    const run: ParagraphGeometry[] = []

    let lo = anchor
    while (map.has(lo - 1)) lo -= 1

    let hi = anchor
    while (map.has(hi + 1)) hi += 1

    for (let i = lo; i <= hi; i++) {
      const geometry = map.get(i)
      if (geometry) run.push(geometry)
    }

    return run
  }

  function nearestMeasured(): number | null {
    const map = measured.value
    const anchor = clampParagraph(toValue(anchor_paragraph), paragraph_count.value)

    if (map.has(anchor)) return anchor

    const total = paragraph_count.value
    for (let r = 1; r < total; r++) {
      if (map.has(anchor + r)) return anchor + r
      if (map.has(anchor - r)) return anchor - r
    }

    return null
  }

  // The `count` nearest paragraphs to the anchor that this width hasn't measured
  // yet — scanning outward so measurement always ripples from the reading position,
  // re-prioritising around a new anchor after a seek.
  function nextTargets(count: number): number[] {
    const map = targetMap()
    const total = target().paragraphs.length
    const anchor = clampParagraph(toValue(anchor_paragraph), total)
    const targets: number[] = []

    if (total === 0) return targets

    if (!map.has(anchor)) targets.push(anchor)

    for (let r = 1; r < total && targets.length < count; r++) {
      const ahead = anchor + r
      if (ahead < total && !map.has(ahead)) targets.push(ahead)

      const behind = anchor - r
      if (behind >= 0 && !map.has(behind) && targets.length < count) targets.push(behind)
    }

    return targets
  }

  function clampParagraph(index: number, total: number): number {
    if (total === 0) return 0

    const safe_index = Number.isFinite(index) ? index : 0
    return Math.min(Math.max(safe_index, 0), total - 1)
  }

  // A book's geometry this layout already holds, by paragraph position.
  function fromCache(book: Book): Map<number, ParagraphGeometry> {
    const store = cache.get(cacheKey())
    const map = new Map<number, ParagraphGeometry>()

    if (!store) return map

    book.paragraphs.forEach((paragraph, position) => {
      const geometry = store.get(signatureOf(paragraph))
      if (geometry) map.set(position, geometry)
    })
    return map
  }

  function isWhole(book: Book, map: Map<number, ParagraphGeometry>): boolean {
    return map.size >= book.paragraphs.length
  }

  // Only the geometry of the paragraphs still in play is worth keeping.
  function prune() {
    const live = new Set<string>()
    for (const book of [shown.value, pending.value]) {
      for (const paragraph of book?.paragraphs ?? []) live.add(signatureOf(paragraph))
    }
    for (const store of cache.values()) {
      const stale = [...store.keys()].filter((signature) => !live.has(signature))
      stale.forEach((signature) => store.delete(signature))
    }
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

    cancel?.()
    pending.value = next
    staged.value = fromCache(next)
    prune()
    batch.value = []

    if (isWhole(next, staged.value)) return commit()

    batch.value = nextTargets(RENDER_BATCH)
    pump()
  }

  // Swap the fully measured pending revision in for the shown book.
  function commit() {
    const book = pending.value

    if (!book) return

    shown.value = book
    measured.value = staged.value
    pending.value = null
    staged.value = new Map()
    batch.value = []
    prune()
  }

  function restart() {
    cancel?.()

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
    gap.value = gap_cache.get(key) ?? 0
    batch.value = []

    if (fully_measured.value) return

    batch.value = nextTargets(RENDER_BATCH)
    pump()
  }

  function pump() {
    cancel = scheduleIdle(step)
  }

  function step(deadline: IdleDeadline) {
    if (!alive) return

    const host = measure_host.value
    const w = toValue(width)

    if (!host || w <= 0) return

    // At least one paragraph per tick — the idle deadline forced by the timeout
    // can be near zero, and progress must not stall behind a busy main thread.
    let position = nextInBatch()
    while (position !== undefined) {
      if (!measureParagraph(host, cacheKey(), position)) break
      if (deadline.timeRemaining() <= MIN_SLICE_MS) break
      position = nextInBatch()
    }

    if (pending.value && isWhole(pending.value, staged.value)) return commit()

    // The batch is done: render the next one, measured once it is in the DOM.
    if (nextInBatch() === undefined) batch.value = nextTargets(RENDER_BATCH)

    if (!isWhole(target(), targetMap())) pump()
  }

  function nextInBatch(): number | undefined {
    const map = targetMap()
    return batch.value.find((position) => !map.has(position))
  }

  function measureParagraph(host: HTMLElement, key: string, position: number): boolean {
    const paragraph = target().paragraphs[position]

    if (!paragraph) return false

    const geometry = readParagraphGeometry(host, band_host.value, paragraph)

    if (!geometry) return false

    const store = cache.get(key) ?? new Map<string, ParagraphGeometry>()
    store.set(signatureOf(paragraph), geometry)
    cache.set(key, store)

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
    gap_cache.set(key, value)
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
