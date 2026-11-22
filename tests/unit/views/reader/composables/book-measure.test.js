import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { createApp, nextTick, ref, shallowRef } from 'vue'
import { useBookMeasure } from '@/views/reader/composables/book-measure'
import { computePagination } from '@/utils/reader/pagination'

vi.useFakeTimers()

let app = null

afterEach(() => {
  app?.unmount()
  app = null
  vi.clearAllTimers()
})

function paragraph(index, word_count) {
  return {
    index,
    sentence: '',
    start: 0,
    end: 0,
    words: Array.from({ length: word_count }, (_, i) => ({ display: `w${i}`, start: i, index: i }))
  }
}

function buildMeasureHost(paragraphs) {
  const host = document.createElement('div')
  for (const p of paragraphs) {
    const p_el = document.createElement('div')
    p_el.setAttribute('data-paragraph', String(p.index))
    p_el.getBoundingClientRect = () => new DOMRect(0, p.index * 200, 0, p.words.length * 10)
    for (const w of p.words) {
      const w_el = document.createElement('span')
      w_el.dataset.wordIndex = String(w.index)
      w_el.dataset.paragraphIndex = String(p.index)
      w_el.getBoundingClientRect = () =>
        new DOMRect(0, p.index * 200 + w.index * 10, 10, 10 + (w.index * 10 + 10))
      p_el.appendChild(w_el)
    }
    host.appendChild(p_el)
  }
  return host
}

// `groups` maps a paragraph index to its sentences' [first word, band height] pairs.
function buildBandHost(groups) {
  const host = document.createElement('div')
  for (const [paragraph_index, bands] of groups) {
    const group = document.createElement('div')
    group.dataset.bandParagraph = String(paragraph_index)
    for (const [word_index, height] of bands) {
      const el = document.createElement('div')
      el.dataset.bandWord = String(word_index)
      Object.defineProperty(el, 'offsetHeight', { value: height, configurable: true })
      group.appendChild(el)
    }
    host.appendChild(group)
  }
  return host
}

function withBookMeasure({
  paragraphs,
  width,
  layout_key,
  measure_host,
  band_host,
  anchor_paragraph,
  revision,
  sentences
}) {
  let result

  const paragraphs_ref = paragraphs
  const width_ref = width
  const anchor_ref = anchor_paragraph ?? ref(0)
  const revision_ref = revision ?? ref(0)

  const host = createApp({
    setup() {
      result = useBookMeasure({
        measure_host: measure_host ?? shallowRef(null),
        band_host: band_host ?? shallowRef(null),
        paragraphs: () => paragraphs_ref.value,
        sentences: sentences ? () => sentences.value : undefined,
        width: () => width_ref.value,
        layout_key: layout_key ? () => layout_key.value : undefined,
        anchor_paragraph: () => anchor_ref.value,
        revision: () => revision_ref.value
      })
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  return { ...result, paragraphs: paragraphs_ref, width: width_ref, anchor_paragraph: anchor_ref }
}

/** Fully drain the idle-tick queue — one paragraph measures per fallback tick. */
async function drain(steps = 10) {
  for (let i = 0; i < steps; i++) {
    vi.advanceTimersByTime(16)
    await nextTick()
  }
}

describe('useBookMeasure', () => {
  test('words is empty before anything has measured', () => {
    const paragraphs = ref([paragraph(0, 3)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    const { words } = withBookMeasure({ paragraphs, width, measure_host })

    expect(words.value).toEqual([])
  })

  test('render_paragraphs exposes the first batch at once, before any idle tick', () => {
    const paragraphs = ref([paragraph(0, 3), paragraph(1, 2)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    const { render_paragraphs } = withBookMeasure({ paragraphs, width, measure_host })

    expect(render_paragraphs.value.map((p) => p.index)).toEqual([0, 1])
  })

  test('render_paragraphs holds a batch around the anchor, never the whole book', async () => {
    const paragraphs = ref(Array.from({ length: 40 }, (_, i) => paragraph(i, 1)))
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const anchor_paragraph = ref(20)

    const { render_paragraphs, fully_measured } = withBookMeasure({
      paragraphs,
      width,
      measure_host,
      anchor_paragraph
    })

    expect(render_paragraphs.value.map((p) => p.index)).toEqual([
      15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26
    ])

    let most = 0
    for (let i = 0; i < 60 && !fully_measured.value; i++) {
      vi.advanceTimersByTime(16)
      await nextTick()
      most = Math.max(most, render_paragraphs.value.length)
    }

    expect(fully_measured.value).toBe(true)
    expect(most).toBeLessThanOrEqual(12)
  })

  test('render_paragraphs empties once every paragraph is measured', async () => {
    const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    const { render_paragraphs, fully_measured } = withBookMeasure({
      paragraphs,
      width,
      measure_host
    })

    await drain()

    expect(fully_measured.value).toBe(true)
    expect(render_paragraphs.value).toEqual([])
  })

  test('fully_measured stays false while paragraphs remain unmeasured', async () => {
    const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    const { fully_measured } = withBookMeasure({ paragraphs, width, measure_host })

    vi.advanceTimersByTime(16)
    await nextTick()

    expect(fully_measured.value).toBe(false)
  })

  test('words stitches the measured paragraphs once fully measured', async () => {
    const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    const { words } = withBookMeasure({ paragraphs, width, measure_host })

    await drain()

    expect(words.value).toHaveLength(4)
    expect(words.value.map((w) => w.index)).toEqual([0, 1, 0, 1])
  })

  test("reads each word's top as its line's, not the glyph inside the leading", async () => {
    const paragraphs = ref([paragraph(0, 2)])
    const host = document.createElement('div')
    const p_el = document.createElement('div')
    p_el.setAttribute('data-paragraph', '0')
    p_el.getBoundingClientRect = () => new DOMRect(0, 100, 0, 180)
    // Lines are 90 tall with each word 18 below its line's top.
    ;[118, 208].forEach((top, i) => {
      const w_el = document.createElement('span')
      w_el.dataset.wordIndex = String(i)
      w_el.dataset.paragraphIndex = '0'
      w_el.getBoundingClientRect = () => new DOMRect(0, top, 10, 38)
      p_el.appendChild(w_el)
    })
    host.appendChild(p_el)

    const { words } = withBookMeasure({
      paragraphs,
      width: ref(300),
      measure_host: shallowRef(host)
    })

    await drain()

    expect(words.value.map((w) => [w.top, w.bottom])).toEqual([
      [0, 56],
      [90, 146]
    ])
  })

  test('bandHeightAt reads each sentence band by its first word after finalize', async () => {
    const paragraphs = ref([paragraph(0, 3)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const band_host = shallowRef(
      buildBandHost([
        [
          0,
          [
            [0, 42],
            [2, 17]
          ]
        ]
      ])
    )

    const { bandHeightAt } = withBookMeasure({ paragraphs, width, measure_host, band_host })

    expect(bandHeightAt(0)).toBe(0)

    await drain()

    expect(bandHeightAt(0)).toBe(42)
    expect(bandHeightAt(2)).toBe(17)
  })

  test('bandHeightAt resolves a sentence band from any word the sentence carries', async () => {
    const paragraphs = ref([paragraph(0, 4)])
    const sentences = ref([
      { ...paragraph(0, 2), index: 0, translation: 'one' },
      {
        ...paragraph(1, 2),
        index: 1,
        translation: 'two',
        words: [2, 3].map((i) => ({ display: `w${i}`, start: i, index: i }))
      }
    ])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const band_host = shallowRef(
      buildBandHost([
        [
          0,
          [
            [0, 42],
            [2, 17]
          ]
        ]
      ])
    )

    const { bandHeightAt } = withBookMeasure({
      paragraphs,
      sentences,
      width,
      measure_host,
      band_host
    })

    await drain()

    expect(bandHeightAt(0)).toBe(42)
    expect(bandHeightAt(1)).toBe(42)
    expect(bandHeightAt(2)).toBe(17)
    expect(bandHeightAt(3)).toBe(17)
  })

  test('bandHeightAt is 0 for a word no measured sentence starts at', async () => {
    const paragraphs = ref([paragraph(0, 3)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const band_host = shallowRef(buildBandHost([[0, [[0, 42]]]]))

    const { bandHeightAt } = withBookMeasure({ paragraphs, width, measure_host, band_host })

    await drain()

    expect(bandHeightAt(1)).toBe(0)
    expect(bandHeightAt(99)).toBe(0)
  })

  test('is empty and schedules nothing when width is not positive', async () => {
    const paragraphs = ref([paragraph(0, 2)])
    const width = ref(0)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    const { words, fully_measured } = withBookMeasure({ paragraphs, width, measure_host })

    await drain(2)

    expect(words.value).toEqual([])
    expect(fully_measured.value).toBe(false)
  })

  test('ripples measurement outward from the anchor paragraph first', async () => {
    const paragraphs = ref([paragraph(0, 1), paragraph(1, 1), paragraph(2, 1)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const anchor_paragraph = ref(2)

    const { render_paragraphs } = withBookMeasure({
      paragraphs,
      width,
      measure_host,
      anchor_paragraph
    })

    vi.advanceTimersByTime(16)
    await nextTick()

    expect(render_paragraphs.value.map((p) => p.index)).toContain(2)
  })

  test('coalesces a NaN anchor paragraph to 0 and still completes measurement', async () => {
    const paragraphs = ref([paragraph(0, 1), paragraph(1, 1), paragraph(2, 1)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const anchor_paragraph = ref(NaN)

    const { render_paragraphs, fully_measured } = withBookMeasure({
      paragraphs,
      width,
      measure_host,
      anchor_paragraph
    })

    vi.advanceTimersByTime(16)
    await nextTick()

    expect(render_paragraphs.value.map((p) => p.index)).toContain(0)

    await drain()

    expect(fully_measured.value).toBe(true)
  })

  test('coalesces an undefined anchor paragraph to 0 and still completes measurement', async () => {
    const paragraphs = ref([paragraph(0, 1), paragraph(1, 1), paragraph(2, 1)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const anchor_paragraph = ref(undefined)

    const { render_paragraphs, fully_measured } = withBookMeasure({
      paragraphs,
      width,
      measure_host,
      anchor_paragraph
    })

    vi.advanceTimersByTime(16)
    await nextTick()

    expect(render_paragraphs.value.map((p) => p.index)).toContain(0)

    await drain()

    expect(fully_measured.value).toBe(true)
  })

  test('a valid numeric anchor paragraph still completes measurement, unchanged by the NaN guard', async () => {
    const paragraphs = ref([paragraph(0, 1), paragraph(1, 1), paragraph(2, 1)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const anchor_paragraph = ref(2)

    const { render_paragraphs, fully_measured } = withBookMeasure({
      paragraphs,
      width,
      measure_host,
      anchor_paragraph
    })

    vi.advanceTimersByTime(16)
    await nextTick()

    expect(render_paragraphs.value.map((p) => p.index)).toContain(2)

    await drain()

    expect(fully_measured.value).toBe(true)
  })

  test('stitches from the nearest already-measured paragraph when the anchor moves past it', async () => {
    const paragraphs = ref([paragraph(0, 1), paragraph(1, 1), paragraph(2, 1)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
    const anchor_paragraph = ref(0)

    const { words } = withBookMeasure({ paragraphs, width, measure_host, anchor_paragraph })

    vi.advanceTimersByTime(16)
    await nextTick()

    anchor_paragraph.value = 2
    await nextTick()

    expect(words.value.map((w) => w.paragraph_index)).toEqual([0])
  })

  test('onBeforeUnmount cancels the pending idle tick', async () => {
    const paragraphs = ref([paragraph(0, 2)])
    const width = ref(300)
    const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

    withBookMeasure({ paragraphs, width, measure_host })

    const cleared = vi.getTimerCount()
    expect(cleared).toBeGreaterThan(0)

    app.unmount()
    app = null

    expect(vi.getTimerCount()).toBe(0)
  })

  describe('cache behaviour', () => {
    test('a repeat at the same column width measures nothing — restores from cache', async () => {
      const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
      const width = ref(300)
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

      const { fully_measured, words } = withBookMeasure({ paragraphs, width, measure_host })
      await drain()
      expect(fully_measured.value).toBe(true)
      const first_pass_words = words.value

      width.value = 400
      await nextTick()
      await drain()
      expect(fully_measured.value).toBe(true)

      width.value = 300
      await nextTick()

      expect(fully_measured.value).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
      expect(words.value).toEqual(first_pass_words)
    })

    test('a new layout key at the same width re-measures; returning to a key restores it', async () => {
      const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
      const width = ref(300)
      const layout_key = ref('300|text-3xl')
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

      const { fully_measured } = withBookMeasure({ paragraphs, width, layout_key, measure_host })
      await drain()
      expect(fully_measured.value).toBe(true)

      layout_key.value = '300|text-4xl'
      await nextTick()
      expect(fully_measured.value).toBe(false)
      await drain()
      expect(fully_measured.value).toBe(true)

      layout_key.value = '300|text-3xl'
      await nextTick()
      expect(fully_measured.value).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
    })

    test('a change unrelated to column width reuses the cache — no re-measure is scheduled', async () => {
      const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
      const width = ref(300)
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
      const anchor_paragraph = ref(0)

      const { fully_measured } = withBookMeasure({
        paragraphs,
        width,
        measure_host,
        anchor_paragraph
      })
      await drain()
      expect(fully_measured.value).toBe(true)

      anchor_paragraph.value = 1
      await nextTick()

      expect(fully_measured.value).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
    })

    test('a paragraphs change (density or lesson switch) clears the cache and re-measures', async () => {
      const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
      const width = ref(300)
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

      const { fully_measured } = withBookMeasure({ paragraphs, width, measure_host })
      await drain()
      expect(fully_measured.value).toBe(true)

      const next_paragraphs = [paragraph(0, 3), paragraph(1, 3)]
      measure_host.value = buildMeasureHost(next_paragraphs)
      paragraphs.value = next_paragraphs
      await nextTick()

      expect(fully_measured.value).toBe(false)
      expect(vi.getTimerCount()).toBeGreaterThan(0)
    })
  })

  describe('a new revision of the lesson', () => {
    async function measuredBook() {
      const paragraphs = ref([paragraph(0, 2), paragraph(1, 2)])
      const width = ref(300)
      const revision = ref(0)
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
      const measure = withBookMeasure({ paragraphs, width, measure_host, revision })
      await drain()
      expect(measure.fully_measured.value).toBe(true)
      return { ...measure, revision, measure_host }
    }

    test('keeps the shown book and its words until the revision has measured whole', async () => {
      const book = await measuredBook()
      const shown_words = book.words.value

      const next = [paragraph(0, 3), paragraph(1, 3)]
      book.measure_host.value = buildMeasureHost(next)
      book.paragraphs.value = next
      book.revision.value = 1
      await nextTick()

      // The revision is what the hidden host measures; the pages still show the old book.
      expect(book.render_paragraphs.value).toEqual(next)
      expect(book.fully_measured.value).toBe(true)
      expect(book.words.value).toEqual(shown_words)

      await drain()

      expect(book.render_paragraphs.value).toEqual([])
      expect(book.words.value.map((w) => w.index)).toEqual([0, 1, 2, 0, 1, 2])
    })

    test('exposes the revision as the shown book only once it swaps in', async () => {
      const paragraphs = shallowRef([paragraph(0, 2)])
      const width = ref(300)
      const revision = ref(0)
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))
      let measure
      const host = createApp({
        setup() {
          measure = useBookMeasure({
            measure_host,
            band_host: shallowRef(null),
            paragraphs: () => paragraphs.value,
            width: () => width.value,
            anchor_paragraph: () => 0,
            revision: () => revision.value
          })
          return () => null
        }
      })
      host.mount(document.createElement('div'))
      app = host
      await drain()
      const first = paragraphs.value

      const next = [paragraph(0, 4)]
      measure_host.value = buildMeasureHost(next)
      paragraphs.value = next
      revision.value = 1
      await nextTick()
      expect(measure.paragraphs.value).toBe(first)

      await drain()
      expect(measure.paragraphs.value).toBe(next)
    })

    test('a revision whose paragraphs all measured before swaps in at once', async () => {
      const book = await measuredBook()

      // Same content, new objects: every paragraph is already in the cache.
      book.paragraphs.value = [paragraph(0, 2), paragraph(1, 2)]
      book.revision.value = 1
      await nextTick()

      expect(book.render_paragraphs.value).toEqual([])
      expect(vi.getTimerCount()).toBe(0)
    })

    test('a paragraph the revision left alone is not measured again', async () => {
      const book = await measuredBook()

      const next = [paragraph(0, 2), paragraph(1, 5)]
      book.measure_host.value = buildMeasureHost(next)
      book.paragraphs.value = next
      book.revision.value = 1
      await nextTick()

      expect(book.render_paragraphs.value.map((p) => p.index)).toEqual([1])
    })

    test('a layout change mid-revision takes the newest book at once', async () => {
      const book = await measuredBook()

      const next = [paragraph(0, 3), paragraph(1, 3)]
      book.measure_host.value = buildMeasureHost(next)
      book.paragraphs.value = next
      book.revision.value = 1
      await nextTick()

      book.width.value = 400
      await nextTick()
      expect(book.fully_measured.value).toBe(false)

      await drain()
      expect(book.words.value.map((w) => w.index)).toEqual([0, 1, 2, 0, 1, 2])
    })
  })

  describe('parity with the flat-measure baseline', () => {
    test('words fed through computePagination matches computePagination fed the same stitched geometry directly', async () => {
      const paragraphs = ref([paragraph(0, 3), paragraph(1, 3)])
      const width = ref(300)
      const measure_host = shallowRef(buildMeasureHost(paragraphs.value))

      const { words } = withBookMeasure({ paragraphs, width, measure_host })
      await drain()

      const adapter_result = computePagination({
        words: words.value,
        split_mode: false,
        two_page: false,
        reduced_height: 999,
        full_height: 999,
        bandHeightAt: () => 0,
        band_max: 0
      })

      const flat_words = words.value.map((w) => ({ ...w }))
      const flat_result = computePagination({
        words: flat_words,
        split_mode: false,
        two_page: false,
        reduced_height: 999,
        full_height: 999,
        bandHeightAt: () => 0,
        band_max: 0
      })

      expect(adapter_result.cuts).toEqual(flat_result.cuts)
      expect(adapter_result.footprints).toEqual(flat_result.footprints)
    })
  })
})
