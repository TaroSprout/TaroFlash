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

function build({ pages, footprints, paragraphs, sentences, active = -1 }) {
  const active_word = ref(active)
  const content = useReaderPageContent({
    pages: computed(() => pages),
    pageFootprints: computed(() => footprints),
    paragraphs: computed(() => paragraphs),
    sentences: computed(() => sentences),
    active_word: () => active_word.value
  })

  return { ...content, active_word }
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

  describe('bandOfPage', () => {
    test('is null when the page has no footprint', () => {
      const { bandOfPage } = build({ pages, footprints: [0, 0, 0], paragraphs: [], sentences })

      expect(bandOfPage(0)).toBeNull()
    })

    test('is null when no footprint is measured for the page', () => {
      const { bandOfPage } = build({ pages, footprints: [], paragraphs: [], sentences })

      expect(bandOfPage(0)).toBeNull()
    })

    test('is null for an empty page even with a footprint', () => {
      const { bandOfPage } = build({ pages, footprints: [10, 10, 10], paragraphs: [], sentences })

      expect(bandOfPage(2)).toBeNull()
    })

    test('is null for a page index that does not exist', () => {
      const { bandOfPage } = build({ pages, footprints: [10], paragraphs: [], sentences })

      expect(bandOfPage(9)).toBeNull()
    })

    test('with no playhead, a page shows the translation of the sentence it opens on', () => {
      const { bandOfPage } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        active: -1
      })

      expect(bandOfPage(0)).toEqual({ height: 24, translation: 'one' })
      expect(bandOfPage(1)).toEqual({ height: 30, translation: 'three' })
    })

    test('with a playhead, every page shows the sentence the audio is on', () => {
      const { bandOfPage } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        active: 2
      })

      expect(bandOfPage(0).translation).toBe('two')
      expect(bandOfPage(1).translation).toBe('two')
    })

    test('follows the active word as it moves', () => {
      const { bandOfPage, active_word } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences,
        active: 0
      })

      expect(bandOfPage(1).translation).toBe('one')

      active_word.value = 4

      expect(bandOfPage(1).translation).toBe('three')
    })

    test('translation is null when the sentence carries none', () => {
      const bare = [sentence(0, [0, 1]), sentence(1, [2, 3]), sentence(2, [4, 5])]
      const { bandOfPage } = build({
        pages,
        footprints: [24, 30, 0],
        paragraphs: [],
        sentences: bare,
        active: 0
      })

      expect(bandOfPage(0)).toEqual({ height: 24, translation: null })
    })
  })
})
