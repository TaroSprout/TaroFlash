import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { computed, createApp, nextTick, ref } from 'vue'
import { useReaderBook } from '@/views/reader/composables/reader-book'

const { mockUsePagination, mockUseReaderPageContent } = vi.hoisted(() => ({
  mockUsePagination: vi.fn(),
  mockUseReaderPageContent: vi.fn()
}))

vi.mock('@/views/reader/composables/pagination', () => ({
  usePagination: mockUsePagination
}))

vi.mock('@/views/reader/composables/page-content', () => ({
  useReaderPageContent: mockUseReaderPageContent
}))

function paragraph(index, word_indices) {
  return {
    index,
    sentence: `p${index}`,
    start: index,
    end: index + 1,
    words: word_indices.map((i) => ({ display: `w${i}`, start: i, index: i }))
  }
}

function page(index, word_start_index, word_end_index, empty = false) {
  return { index, word_start_index, word_end_index, footprint: 0, empty }
}

const FALLBACK_PARAGRAPHS = [paragraph(0, [0, 1]), paragraph(1, [2, 3]), paragraph(2, [4, 5])]
const FALLBACK_SENTENCES = [paragraph(0, [0, 1])]

let app
let pagination
let state

function setup(overrides = {}) {
  state = {
    pages: ref([page(0, 0, 1), page(1, 2, 3), page(2, 4, 5)]),
    measured: ref(null),
    turn_destination: ref(undefined),
    two_page: ref(false)
  }

  pagination = {
    pages: state.pages,
    page_count: computed(() => state.pages.value.length),
    pageFootprints: computed(() => []),
    spread_keys: computed(() => []),
    pageIndexOfWord: (word) =>
      state.pages.value.findIndex(
        (p) => !p.empty && word >= p.word_start_index && word <= p.word_end_index
      ),
    spreadKeyOf: (word) => {
      const index = pagination.pageIndexOfWord(word)
      return index < 0 ? undefined : state.pages.value[index].word_start_index
    }
  }
  mockUsePagination.mockReturnValue(pagination)
  mockUseReaderPageContent.mockReturnValue({ pinned_band: ref(null), slicesForPage: vi.fn() })

  let book
  app = createApp({
    setup() {
      book = useReaderBook({
        measured: () => state.measured.value,
        paragraphs: FALLBACK_PARAGRAPHS,
        sentences: FALLBACK_SENTENCES,
        active_word: () => -1,
        turn_destination: () => state.turn_destination.value,
        two_page: () => state.two_page.value,
        reduced_height: () => 100,
        full_height: () => 200,
        band_max: () => 50,
        ...overrides
      })
      return () => {}
    }
  })
  app.mount(document.createElement('div'))

  return book
}

function measuredBook(words, paragraphs, sentences) {
  return { words, paragraphs, sentences, bandHeightAt: vi.fn(() => 7) }
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  app?.unmount()
})

describe('useReaderBook', () => {
  describe('paragraphs', () => {
    test('falls back to the lesson paragraphs until the book is measured', () => {
      const book = setup()

      expect(book.paragraphs.value).toEqual(FALLBACK_PARAGRAPHS)
    })

    test('prefers the measured paragraphs once the book is measured', () => {
      const book = setup()
      const measured_paragraphs = [paragraph(0, [0, 1, 2])]

      state.measured.value = measuredBook([], measured_paragraphs, [])

      expect(book.paragraphs.value).toEqual(measured_paragraphs)
    })

    test('hands page content the measured sentences, else the lesson sentences', () => {
      setup()
      const { sentences } = mockUseReaderPageContent.mock.calls.at(-1)[0]
      expect(sentences.value).toEqual(FALLBACK_SENTENCES)

      const measured_sentences = [paragraph(0, [0])]
      state.measured.value = measuredBook([], [], measured_sentences)

      expect(sentences.value).toEqual(measured_sentences)
    })

    test('hands pagination no words until the book is measured, then the measured words', () => {
      setup()
      const { words, bandHeightAt } = mockUsePagination.mock.calls.at(-1)[0]
      expect(words()).toEqual([])
      expect(bandHeightAt(3)).toBe(0)

      const measured_words = [{ index: 0 }]
      state.measured.value = measuredBook(measured_words, [], [])

      expect(words()).toEqual(measured_words)
      expect(bandHeightAt(3)).toBe(7)
    })
  })

  describe('anchor_paragraph', () => {
    test('is the paragraph holding the locator', async () => {
      const book = setup()
      expect(book.anchor_paragraph.value).toBe(0)

      book.moveTo(4)
      await nextTick()

      expect(book.anchor_paragraph.value).toBe(2)
    })

    test('is 0 when no paragraph holds the locator', async () => {
      const book = setup()

      book.moveTo(99)
      await nextTick()

      expect(book.anchor_paragraph.value).toBe(0)
    })
  })

  describe('laid_out', () => {
    test('is true when the locator and fold anchor sit on a laid-out page and the spread is closed by a later page', async () => {
      const book = setup()
      await nextTick()

      expect(book.laid_out.value).toBe(true)
    })

    test('is false when the locator sits off every laid-out page', async () => {
      const book = setup()

      book.moveTo(40)
      await nextTick()

      expect(book.laid_out.value).toBe(false)
    })

    test('is false when the fold anchor sits off every laid-out page', async () => {
      const book = setup()
      await nextTick()

      state.pages.value = [page(0, 10, 11), page(1, 12, 13), page(2, 14, 15)]
      await nextTick()

      expect(book.laid_out.value).toBe(false)
    })

    test('is false when the locator lands on only the empty page', async () => {
      const book = setup()
      state.pages.value = [page(0, 0, 0, true), page(1, 2, 3), page(2, 4, 5)]
      await nextTick()

      expect(book.laid_out.value).toBe(false)
    })

    test('on the last page is false while the measured words stop short of the book last word', async () => {
      const book = setup()
      state.measured.value = measuredBook([{ index: 3 }], FALLBACK_PARAGRAPHS, [])
      book.moveTo(4)
      await nextTick()

      expect(book.laid_out.value).toBe(false)
    })

    test('on the last page is true once the measured words reach the book last word', async () => {
      const book = setup()
      state.measured.value = measuredBook([{ index: 5 }], FALLBACK_PARAGRAPHS, [])
      book.moveTo(4)
      await nextTick()

      expect(book.laid_out.value).toBe(true)
    })

    test('in two-page mode a locator on the second-to-last page of a spread that ends the book waits for the full book', async () => {
      const book = setup()
      state.pages.value = [page(0, 0, 1), page(1, 2, 3), page(2, 4, 5), page(3, 6, 7)]
      state.measured.value = measuredBook([{ index: 3 }], FALLBACK_PARAGRAPHS, [])
      book.moveTo(4)
      await nextTick()
      expect(book.laid_out.value).toBe(true)

      state.two_page.value = true
      await nextTick()
      expect(book.laid_out.value).toBe(false)

      state.measured.value = measuredBook([{ index: 5 }], FALLBACK_PARAGRAPHS, [])
      await nextTick()
      expect(book.laid_out.value).toBe(true)
    })

    test('in two-page mode a locator on the first spread is laid out while later pages exist', async () => {
      const book = setup()
      state.two_page.value = true
      await nextTick()

      expect(book.laid_out.value).toBe(true)
    })
  })

  describe('pinned spread key', () => {
    test('is the locator when no turn is in flight', async () => {
      const book = setup()
      const { pinned_spread_key } = mockUseReaderPageContent.mock.calls.at(-1)[0]

      expect(pinned_spread_key()).toBe(0)

      book.moveTo(3)
      await nextTick()

      expect(pinned_spread_key()).toBe(3)
    })

    test('is the turn destination while a turn is in flight', async () => {
      const book = setup()
      const { pinned_spread_key } = mockUseReaderPageContent.mock.calls.at(-1)[0]
      book.moveTo(3)
      state.turn_destination.value = 24
      await nextTick()

      expect(pinned_spread_key()).toBe(24)
    })

    test('keeps a turn destination of 0 rather than falling back to the locator', async () => {
      const book = setup()
      const { pinned_spread_key } = mockUseReaderPageContent.mock.calls.at(-1)[0]
      book.moveTo(3)
      state.turn_destination.value = 0
      await nextTick()

      expect(pinned_spread_key()).toBe(0)
    })
  })
})
