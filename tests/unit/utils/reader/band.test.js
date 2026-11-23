import { describe, test, expect } from 'vite-plus/test'
import {
  bandHeightsByWord,
  pageBandSentence,
  paragraphBandSentences,
  sentenceOfWordMap
} from '@/utils/reader/band'

// Sentence i covers words [3i, 3i + 2].
function sentence(index, translation = `t${index}`) {
  return {
    index,
    sentence: `s${index}`,
    translation,
    start: index,
    end: index + 1,
    words: [0, 1, 2].map((k) => ({ display: `w${3 * index + k}`, start: 0, index: 3 * index + k }))
  }
}

function paragraphOf(...members) {
  return { ...members[0], words: members.flatMap((s) => s.words) }
}

const SENTENCES = [0, 1, 2, 3].map((i) => sentence(i))
const MAP = sentenceOfWordMap(SENTENCES)

describe('paragraphBandSentences', () => {
  test('lists every sentence that starts in the paragraph, keyed by its first word', () => {
    const paragraph = paragraphOf(SENTENCES[1], SENTENCES[2])
    expect(paragraphBandSentences(paragraph, SENTENCES)).toEqual([
      { word_index: 3, translation: 't1' },
      { word_index: 6, translation: 't2' }
    ])
  })

  test('skips a sentence carried in from the paragraph before', () => {
    const paragraph = {
      ...SENTENCES[1],
      words: [...SENTENCES[1].words.slice(1), ...SENTENCES[2].words]
    }
    expect(paragraphBandSentences(paragraph, SENTENCES)).toEqual([
      { word_index: 6, translation: 't2' }
    ])
  })

  test('skips sentences without a translation', () => {
    const sentences = [sentence(0), sentence(1, null)]
    expect(paragraphBandSentences(paragraphOf(...sentences), sentences)).toEqual([
      { word_index: 0, translation: 't0' }
    ])
  })

  test('an empty paragraph has nothing to show', () => {
    expect(paragraphBandSentences({ ...SENTENCES[0], words: [] }, SENTENCES)).toEqual([])
  })
})

describe('pageBandSentence', () => {
  test('shows the playing sentence when it is on the page', () => {
    const page = { word_start_index: 3, word_end_index: 8 }
    expect(pageBandSentence(page, SENTENCES[2], SENTENCES, MAP)).toBe(SENTENCES[2])
  })

  test('shows the playing sentence when it was carried over from the page before', () => {
    const page = { word_start_index: 4, word_end_index: 8 }
    expect(pageBandSentence(page, SENTENCES[1], SENTENCES, MAP)).toBe(SENTENCES[1])
  })

  test('shows the playing sentence on a page that does not hold it', () => {
    const page = { word_start_index: 9, word_end_index: 11 }
    expect(pageBandSentence(page, SENTENCES[0], SENTENCES, MAP)).toBe(SENTENCES[0])
  })

  test('with nothing playing, shows the sentence the page opens on', () => {
    const page = { word_start_index: 6, word_end_index: 11 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBe(SENTENCES[2])
  })

  test('a page opening mid-sentence shows the next sentence if it starts on the page', () => {
    const page = { word_start_index: 4, word_end_index: 7 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBe(SENTENCES[2])
  })

  test('a page wholly inside a carried-over sentence shows nothing', () => {
    const page = { word_start_index: 4, word_end_index: 5 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBeNull()
  })
})

describe('pageBandSentence for a band-only page', () => {
  test('with no playhead, shows the sentence the page opens on', () => {
    const page = { word_start_index: 4, word_end_index: 3 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBe(SENTENCES[1])
  })

  test('a page holding text still skips a sentence it opens mid-way', () => {
    const page = { word_start_index: 4, word_end_index: 4 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBeNull()
  })
})

describe('bandHeightsByWord', () => {
  test('gives every word of a sentence the height measured at its first word', () => {
    const map = bandHeightsByWord(
      [
        { word_index: 0, height: 30 },
        { word_index: 6, height: 50 }
      ],
      SENTENCES
    )

    expect([...map]).toEqual([
      [0, 30],
      [1, 30],
      [2, 30],
      [6, 50],
      [7, 50],
      [8, 50]
    ])
  })

  test('keys a band only by its own word when no sentence starts there', () => {
    const map = bandHeightsByWord([{ word_index: 99, height: 12 }], SENTENCES)

    expect([...map]).toEqual([[99, 12]])
  })

  test('is empty with no bands', () => {
    expect(bandHeightsByWord([], SENTENCES).size).toBe(0)
  })
})
