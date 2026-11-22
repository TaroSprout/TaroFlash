import { describe, test, expect } from 'vite-plus/test'
import { computePagination, foldAnchored, pageIndexOfWord } from '@/utils/reader/pagination'

function word(index, paragraph_index, top, bottom) {
  return { index, paragraph_index, top, bottom }
}

describe('computePagination', () => {
  test('single-page mode cuts once the running footprint exceeds the page budget', () => {
    const words = [
      word(10, 0, 0, 18),
      word(11, 0, 20, 38),
      word(12, 0, 40, 58),
      word(13, 0, 60, 78),
      word(14, 0, 80, 98),
      word(15, 0, 100, 118),
      word(16, 0, 120, 138)
    ]

    const result = computePagination({
      words,
      split_mode: false,
      two_page: false,
      reduced_height: 100,
      full_height: 999,
      bandHeightAt: () => 0,
      band_max: 0
    })

    expect(result.cuts).toEqual([5])
    expect(result.footprints).toEqual([0, 0])
    expect(pageIndexOfWord(result.word_page, 14)).toBe(0)
    expect(pageIndexOfWord(result.word_page, 15)).toBe(1)
    expect(pageIndexOfWord(result.word_page, 16)).toBe(1)
  })

  test('two-page mode respects the injected band reservation and the primary/secondary budgets', () => {
    const words = [
      word(0, 0, 0, 10),
      word(1, 0, 10, 20),
      word(2, 0, 20, 30),
      word(3, 0, 30, 40),
      word(4, 1, 40, 50),
      word(5, 1, 50, 70),
      word(6, 1, 70, 200)
    ]

    const bandHeightAt = (word_index) => ({ 0: 20, 4: 5, 6: 5 })[word_index] ?? 0

    const result = computePagination({
      words,
      split_mode: true,
      two_page: true,
      reduced_height: 60,
      full_height: 120,
      bandHeightAt,
      band_max: 15
    })

    expect(result.cuts).toEqual([4, 6, 6])
    expect(result.footprints).toEqual([15, 0, 60, 0])
    expect(pageIndexOfWord(result.word_page, 3)).toBe(0)
    expect(pageIndexOfWord(result.word_page, 4)).toBe(1)
    expect(pageIndexOfWord(result.word_page, 5)).toBe(1)
    expect(pageIndexOfWord(result.word_page, 6)).toBe(3)
  })

  test('a page no sentence starts on reserves no band and fits more words', () => {
    const words = Array.from({ length: 10 }, (_, i) => word(i, 0, i * 10, i * 10 + 10))

    // One long sentence starts at word 0 and carries on past the first page.
    const result = computePagination({
      words,
      split_mode: true,
      two_page: false,
      reduced_height: 50,
      full_height: 999,
      bandHeightAt: (word_index) => (word_index === 0 ? 20 : 0),
      band_max: 30
    })

    expect(result.cuts).toEqual([3, 8])
    expect(result.footprints).toEqual([20, 0, 0])
  })

  test('a page reserves the tallest band among sentences that carry over onto it', () => {
    const words = Array.from({ length: 10 }, (_, i) => word(i, 0, i * 10, i * 10 + 10))

    const result = computePagination({
      words,
      split_mode: true,
      two_page: false,
      reduced_height: 50,
      full_height: 999,
      bandHeightAt: (word_index) => (word_index <= 4 ? 20 : 0),
      band_max: 30
    })

    expect(result.cuts).toEqual([3, 6])
    expect(result.footprints).toEqual([20, 20, 0])
  })

  test('a band taller than band_max reserves band_max', () => {
    const words = Array.from({ length: 3 }, (_, i) => word(i, 0, i * 10, i * 10 + 10))

    const result = computePagination({
      words,
      split_mode: true,
      two_page: false,
      reduced_height: 50,
      full_height: 999,
      bandHeightAt: () => 100,
      band_max: 20
    })

    expect(result.footprints).toEqual([20])
  })

  test('a single page never turns band-only, however tall the band', () => {
    const words = [word(0, 0, 0, 10), word(1, 0, 10, 20)]

    const result = computePagination({
      words,
      split_mode: true,
      two_page: false,
      reduced_height: 50,
      full_height: 999,
      bandHeightAt: () => 49,
      band_max: 49
    })

    expect(result.cuts).toEqual([1])
    expect(result.footprints).toEqual([49, 49])
    expect(pageIndexOfWord(result.word_page, 0)).toBe(0)
  })

  test('a translation leaving less than a line on the left page makes it band-only and flows the words right', () => {
    const words = [word(0, 0, 0, 10), word(1, 0, 10, 20)]

    const result = computePagination({
      words,
      split_mode: true,
      two_page: true,
      reduced_height: 50,
      full_height: 50,
      bandHeightAt: () => 45,
      band_max: 50
    })

    expect(result.cuts).toEqual([0])
    expect(result.footprints).toEqual([50, 0])
    expect(pageIndexOfWord(result.word_page, 0)).toBe(1)
    expect(pageIndexOfWord(result.word_page, 1)).toBe(1)
  })

  test('a translation leaving exactly one line of text keeps the words on the left page', () => {
    const words = [word(0, 0, 0, 10)]

    const result = computePagination({
      words,
      split_mode: true,
      two_page: true,
      reduced_height: 50,
      full_height: 50,
      bandHeightAt: () => 40,
      band_max: 50
    })

    expect(result.footprints).toEqual([40])
    expect(pageIndexOfWord(result.word_page, 0)).toBe(0)
  })

  test('an unmeasured word index is a miss — page -1', () => {
    const result = computePagination({
      words: [word(0, 0, 0, 10)],
      split_mode: false,
      two_page: false,
      reduced_height: 100,
      full_height: 100,
      bandHeightAt: () => 0,
      band_max: 0
    })

    expect(pageIndexOfWord(result.word_page, 999)).toBe(-1)
  })
})

function paginationInput(overrides = {}) {
  return {
    words: [],
    split_mode: false,
    two_page: false,
    reduced_height: 100,
    full_height: 999,
    bandHeightAt: () => 0,
    band_max: 0,
    ...overrides
  }
}

describe('foldAnchored', () => {
  test('is empty for an empty word list', () => {
    const result = foldAnchored({ ...paginationInput(), anchor_word: 0 })

    expect(result).toEqual({ pages: [], footprints: [], word_page: new Map(), anchor_page: 0 })
  })

  test('single-page spread has parity with computePagination when the anchor is the first word', () => {
    const words = [
      word(10, 0, 0, 18),
      word(11, 0, 20, 38),
      word(12, 0, 40, 58),
      word(13, 0, 60, 78),
      word(14, 0, 80, 98),
      word(15, 0, 100, 118),
      word(16, 0, 120, 138)
    ]

    const input = paginationInput({ words, reduced_height: 100 })
    const flat = computePagination(input)
    const anchored = foldAnchored({ ...input, anchor_word: 10 })

    expect(anchored.anchor_page).toBe(0)
    expect(anchored.footprints).toEqual(flat.footprints)
    for (const w of words) {
      expect(pageIndexOfWord(anchored.word_page, w.index)).toBe(
        pageIndexOfWord(flat.word_page, w.index)
      )
    }
  })

  test('two-page spread has parity with computePagination when the anchor is the first word', () => {
    const words = [
      word(0, 0, 0, 10),
      word(1, 0, 10, 20),
      word(2, 0, 20, 30),
      word(3, 0, 30, 40),
      word(4, 1, 40, 50),
      word(5, 1, 50, 70),
      word(6, 1, 70, 200)
    ]

    const bandHeightAt = (word_index) => ({ 0: 20, 4: 5, 6: 5 })[word_index] ?? 0

    const input = paginationInput({
      words,
      split_mode: true,
      two_page: true,
      reduced_height: 60,
      full_height: 120,
      bandHeightAt,
      band_max: 15
    })
    const flat = computePagination(input)
    const anchored = foldAnchored({ ...input, anchor_word: 0 })

    expect(anchored.anchor_page).toBe(0)
    expect(anchored.footprints).toEqual(flat.footprints)
    for (const w of words) {
      expect(pageIndexOfWord(anchored.word_page, w.index)).toBe(
        pageIndexOfWord(flat.word_page, w.index)
      )
    }
  })

  test('the anchor page word range is invariant to earlier pages being added ahead of it', () => {
    const words = [
      word(10, 0, 0, 18),
      word(11, 0, 20, 38),
      word(12, 0, 40, 58),
      word(13, 0, 60, 78)
    ]

    const input = paginationInput({ words, reduced_height: 40 })

    const withoutEarlier = foldAnchored({ ...input, anchor_word: 12 })
    const anchorRangeWithout = withoutEarlier.pages[withoutEarlier.anchor_page]

    const earlierWords = [word(8, 0, -40, -22), word(9, 0, -20, -2), ...words]
    const withEarlier = foldAnchored({ ...input, words: earlierWords, anchor_word: 12 })
    const anchorRangeWith = withEarlier.pages[withEarlier.anchor_page]

    expect(anchorRangeWith.start - anchorRangeWithout.start).not.toBe(0)
    expect(pageIndexOfWord(withEarlier.word_page, 12)).toBe(withEarlier.anchor_page)
    expect(anchorRangeWith.end - anchorRangeWith.start).toBe(
      anchorRangeWithout.end - anchorRangeWithout.start
    )
  })

  test('a two-page layout with an odd backward-count pads a blank leading page', () => {
    const words = [word(0, 0, 0, 18), word(1, 0, 20, 38), word(2, 0, 40, 58), word(3, 0, 60, 78)]

    const input = paginationInput({ words, two_page: true, reduced_height: 20, full_height: 20 })
    const result = foldAnchored({ ...input, anchor_word: 3 })

    expect(result.pages[0]).toMatchObject({ empty: true, start: 0, end: 0 })
  })

  test('a band-only left page opens the right page with the words it displaced', () => {
    const words = Array.from({ length: 6 }, (_, i) => word(i, 0, i * 10, i * 10 + 10))

    const result = foldAnchored(
      paginationInput({
        words,
        split_mode: true,
        two_page: true,
        reduced_height: 50,
        full_height: 50,
        bandHeightAt: (word_index) => (word_index === 5 ? 45 : 0),
        band_max: 50,
        anchor_word: 5
      })
    )

    expect(result.pages[0]).toMatchObject({ empty: true })
    expect(result.pages[1]).toMatchObject({ start: 0, end: 5, footprint: 0 })
    expect(result.pages[2]).toMatchObject({ start: 5, end: 5, footprint: 50, empty: false })
    expect(result.pages[3]).toMatchObject({ start: 5, end: 6 })
    expect(result.anchor_page).toBe(2)
    expect(pageIndexOfWord(result.word_page, 5)).toBe(3)
  })

  test('packing backward turns a left page band-only and keeps walking without looping', () => {
    const words = Array.from({ length: 7 }, (_, i) => word(i, 0, i * 10, i * 10 + 10))

    const result = foldAnchored(
      paginationInput({
        words,
        split_mode: true,
        two_page: true,
        reduced_height: 50,
        full_height: 10,
        bandHeightAt: (word_index) => (word_index === 5 ? 45 : 0),
        band_max: 50,
        anchor_word: 6
      })
    )

    expect(result.pages.map((p) => [p.start, p.end, p.footprint])).toEqual([
      [0, 4, 0],
      [4, 5, 0],
      [5, 5, 50],
      [5, 6, 0],
      [6, 7, 0]
    ])
    expect(result.anchor_page).toBe(4)
    expect(pageIndexOfWord(result.word_page, 4)).toBe(1)
    expect(pageIndexOfWord(result.word_page, 5)).toBe(3)
  })
  describe('backward band-only decision for a left page', () => {
    const words = Array.from({ length: 15 }, (_, i) => word(i, 0, i * 10, i * 10 + 10))

    const fold = (bandHeightAt) =>
      foldAnchored(
        paginationInput({
          words,
          split_mode: true,
          two_page: true,
          reduced_height: 50,
          full_height: 50,
          bandHeightAt,
          band_max: 50,
          anchor_word: 10
        })
      )

    const shape = (result) => result.pages.map((p) => [p.start, p.end, p.footprint, p.empty])

    const expectEveryWordPaged = (result) => {
      for (const w of words) {
        expect(pageIndexOfWord(result.word_page, w.index)).toBeGreaterThanOrEqual(0)
      }
    }

    test('caps the left page band so its own tall sentence still leaves a line, rather than going band-only', () => {
      const result = fold((word_index) => (word_index < 5 ? 45 : word_index < 10 ? 10 : 0))

      expect(shape(result)).toEqual([
        [0, 0, 0, true],
        [0, 4, 0, false],
        [4, 5, 40, false],
        [5, 10, 0, false],
        [10, 15, 0, false]
      ])
      expect(result.anchor_page).toBe(4)
      expectEveryWordPaged(result)
    })

    test('a paired right page whose own sentence is too tall still gives a band-only left page', () => {
      const result = fold((word_index) => (word_index >= 5 && word_index < 10 ? 45 : 0))

      expect(shape(result)).toEqual([
        [0, 0, 0, true],
        [0, 5, 0, false],
        [5, 5, 50, false],
        [5, 10, 0, false],
        [10, 15, 0, false]
      ])
      expect(result.anchor_page).toBe(4)
      expectEveryWordPaged(result)
    })
  })
})
