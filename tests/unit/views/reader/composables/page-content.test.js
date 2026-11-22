import { describe, test, expect } from 'vite-plus/test'
import { computed, ref } from 'vue'
import { useReaderPageContent } from '@/views/reader/composables/page-content'

function word(index) {
  return { index, text: `w${index}` }
}

function sentence(index, word_indices, translation) {
  return {
    index,
    sentence: `s${index}`,
    translation,
    start: index,
    end: index + 1,
    words: word_indices.map(word)
  }
}

function page(index, word_start_index, word_end_index, empty = false) {
  return { index, word_start_index, word_end_index, footprint: 0, empty }
}

function build({
  pages,
  footprints,
  paragraphs,
  sentences,
  active = -1,
  spread_keys = [0, 4, 99],
  two_page = false,
  pinned = 0,
  bandHeightAt = () => 0
}) {
  const active_word = ref(active)
  const pinned_key = ref(pinned)
  const content = useReaderPageContent({
    pages: computed(() => pages),
    pageFootprints: computed(() => footprints),
    paragraphs: computed(() => paragraphs),
    sentences: computed(() => sentences),
    active_word: () => active_word.value,
    spread_keys: computed(() => spread_keys),
    two_page: () => two_page,
    pinned_spread_key: () => pinned_key.value,
    bandHeightAt
  })

  return { ...content, active_word, pinned_key }
}

const first = sentence(0, [0, 1], 'one')
const second = sentence(1, [2, 3], 'two')
const third = sentence(2, [4, 5], 'three')
const sentences = [first, second, third]
const pages = [page(0, 0, 3), page(1, 4, 5), page(2, 0, 0, true)]

describe('useReaderPageContent', () => {
  describe('slicesForPage', () => {
    const paragraphs = [
      { ...sentence(0, [0, 1, 2], 'p0'), index: 0 },
      { ...sentence(1, [3, 4, 5], 'p1'), index: 1 }
    ]

    test('cuts each paragraph down to the words on the page', () => {
      const { slicesForPage } = build({ pages, footprints: [], paragraphs, sentences })

      const slices = slicesForPage(0)

      expect(slices.map((s) => s.paragraph_index)).toEqual([0, 1])
      expect(slices[0].words.map((w) => w.index)).toEqual([0, 1, 2])
      expect(slices[1].words.map((w) => w.index)).toEqual([3])
    })

    test('carries the parent paragraph translation onto each slice', () => {
      const { slicesForPage } = build({ pages, footprints: [], paragraphs, sentences })

      expect(slicesForPage(1).map((s) => s.translation)).toEqual(['p1'])
    })

    test('returns no slices for an empty page', () => {
      const { slicesForPage } = build({ pages, footprints: [], paragraphs, sentences })

      expect(slicesForPage(2)).toEqual([])
    })

    test('returns no slices for a page index that does not exist', () => {
      const { slicesForPage } = build({ pages, footprints: [], paragraphs, sentences })

      expect(slicesForPage(9)).toEqual([])
    })
  })

  describe('pinned_band', () => {
    test('is empty when the pinned page does not exist', () => {
      const { pinned_band } = build({ pages: [], footprints: [], paragraphs: [], sentences })

      expect(pinned_band.value).toEqual({ height: 0, translation: null, capped: false })
    })

    test('is empty for an empty page even with a footprint', () => {
      const { pinned_band } = build({
        pages,
        footprints: [10, 10, 10],
        paragraphs: [],
        sentences,
        spread_keys: [0, 4, 99],
        pinned: 99
      })

      expect(pinned_band.value).toEqual({ height: 0, translation: null, capped: false })
    })

    test('keeps a zero height when no footprint is measured for the page', () => {
      const { pinned_band } = build({ pages, footprints: [], paragraphs: [], sentences })

      expect(pinned_band.value).toEqual({ height: 0, translation: 'one', capped: false })
    })

    test('with no playhead, shows the translation of the sentence the pinned page opens on', () => {
      const { pinned_band, pinned_key } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences
      })

      expect(pinned_band.value).toEqual({ height: 24, translation: 'one', capped: false })

      pinned_key.value = 4

      expect(pinned_band.value).toEqual({ height: 30, translation: 'three', capped: false })
    })

    test('with a playhead, every page shows the sentence the audio is on', () => {
      const { pinned_band, pinned_key } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        active: 2
      })

      expect(pinned_band.value.translation).toBe('two')

      pinned_key.value = 4

      expect(pinned_band.value.translation).toBe('two')
    })

    test('follows the active word as it moves', () => {
      const { pinned_band, active_word } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        active: 0
      })

      expect(pinned_band.value.translation).toBe('one')

      active_word.value = 4

      expect(pinned_band.value.translation).toBe('three')
    })

    test('translation is null when the sentence carries none', () => {
      const bare = [sentence(0, [0, 1]), sentence(1, [2, 3]), sentence(2, [4, 5])]
      const { pinned_band } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences: bare,
        active: 0,
        bandHeightAt: () => 100
      })

      expect(pinned_band.value).toEqual({ height: 24, translation: null, capped: false })
    })

    test('an unknown pinned key reads the first page', () => {
      const { pinned_band } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        pinned: -5
      })

      expect(pinned_band.value.height).toBe(24)
    })

    test('two-page mode pins the left page of the pinned spread', () => {
      const { pinned_band } = build({
        pages: [page(0, 0, 1), page(1, 2, 3), page(2, 4, 5), page(3, 6, 7)],
        footprints: [11, 22, 33, 44],
        paragraphs: [],
        sentences,
        spread_keys: [0, 4],
        two_page: true,
        pinned: 4
      })

      expect(pinned_band.value.height).toBe(33)
    })

    test('is capped when the shown sentence measures taller than the height given', () => {
      const { pinned_band } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        bandHeightAt: (word_index) => (word_index === 0 ? 25 : 0)
      })

      expect(pinned_band.value.capped).toBe(true)
    })

    test('is not capped when the shown sentence measures exactly the height given', () => {
      const { pinned_band } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        bandHeightAt: () => 24
      })

      expect(pinned_band.value.capped).toBe(false)
    })

    test('measures the playing sentence from its first word, wherever it sits', () => {
      const { pinned_band } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        active: 4,
        bandHeightAt: (word_index) => (word_index === 4 ? 90 : 0)
      })

      expect(pinned_band.value).toEqual({ height: 24, translation: 'three', capped: true })
    })

    test('a band-only page shows the sentence it opens on', () => {
      const { pinned_band } = build({
        pages: [{ index: 0, word_start_index: 2, word_end_index: 1, footprint: 50, empty: false }],
        footprints: [50],
        paragraphs: [],
        sentences,
        spread_keys: [0]
      })

      expect(pinned_band.value).toEqual({ height: 50, translation: 'two', capped: false })
    })
  })
})
