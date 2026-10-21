import { describe, test, expect } from 'vite-plus/test'
import { pageBandSentence, paragraphBandTranslations, sentenceOfWordMap } from '@/utils/reader/band'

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

describe('paragraphBandTranslations', () => {
  test('lists the translations of every sentence that starts in the paragraph', () => {
    const paragraph = paragraphOf(SENTENCES[1], SENTENCES[2])
    expect(paragraphBandTranslations(paragraph, SENTENCES)).toEqual(['t1', 't2'])
  })

  test('skips sentences without a translation', () => {
    const sentences = [sentence(0), sentence(1, null)]
    expect(paragraphBandTranslations(paragraphOf(...sentences), sentences)).toEqual(['t0'])
  })

  test('an empty paragraph has nothing to show', () => {
    expect(paragraphBandTranslations({ ...SENTENCES[0], words: [] }, SENTENCES)).toEqual([])
  })
})

describe('pageBandSentence', () => {
  test('shows the playing sentence when it starts on or after the page', () => {
    const page = { word_start_index: 3, word_end_index: 8 }
    expect(pageBandSentence(page, SENTENCES[3], SENTENCES, MAP)).toBe(SENTENCES[3])
  })

  test('a playing sentence carried over from the page before falls back to the opening one', () => {
    const page = { word_start_index: 3, word_end_index: 8 }
    expect(pageBandSentence(page, SENTENCES[0], SENTENCES, MAP)).toBe(SENTENCES[1])
  })

  test('with nothing playing, shows the sentence the page opens on', () => {
    const page = { word_start_index: 6, word_end_index: 11 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBe(SENTENCES[2])
  })

  test('a page opening mid-sentence shows the next sentence if it starts on the page', () => {
    const page = { word_start_index: 4, word_end_index: 7 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBe(SENTENCES[2])
  })

  test('a page wholly inside a carried-over sentence shows that sentence', () => {
    const page = { word_start_index: 4, word_end_index: 5 }
    expect(pageBandSentence(page, null, SENTENCES, MAP)).toBe(SENTENCES[1])
  })
})
