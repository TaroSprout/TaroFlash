import { describe, test, expect } from 'vite-plus/test'
import { computed } from 'vue'
import { ReaderParagraph } from '@tests/support/views/reader/sections/reader-paragraph/reader-paragraph'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

const WORDS = [
  { display: 'hello', start: 0, index: 0 },
  { display: 'sekai', start: 1, index: 1, reading: 'せかい' }
]

function mountParagraph(props = {}) {
  return ReaderParagraph.mount({
    shallow: true,
    props: { words: WORDS, paragraphIndex: 0, ...props }
  })
}

describe('ReaderParagraph', () => {
  test('renders one reader-word per word, in order', () => {
    const wrapper = mountParagraph()

    const words = wrapper.words
    expect(words).toHaveLength(2)
    expect(words[0].text()).toContain('hello')
    expect(words[1].text()).toContain('sekai')
  })

  test('each word carries its own index and the paragraph index', () => {
    const wrapper = mountParagraph()

    const words = wrapper.words
    expect(words[0].attr('data-word-index')).toBe('0')
    expect(words[1].attr('data-word-index')).toBe('1')
    expect(words[0].attr('data-paragraph-index')).toBe('0')
    expect(words[1].attr('data-paragraph-index')).toBe('0')
  })

  test('carries the word display text on data-word-text for text reconstruction', () => {
    const wrapper = mountParagraph()

    const words = wrapper.words
    expect(words[0].attr('data-word-text')).toBe('hello')
    expect(words[1].attr('data-word-text')).toBe('sekai')
  })

  test('renders a reading as rt only for words that have one', () => {
    const wrapper = mountParagraph()

    const words = wrapper.words
    expect(words[0].reading.exists()).toBe(false)
    const reading = words[1].reading
    expect(reading.exists()).toBe(true)
    expect(reading.text()).toBe('せかい')
  })

  test('the root carries the paragraph index as a data attribute', () => {
    const wrapper = mountParagraph({ paragraphIndex: 3 })

    expect(wrapper.attr('data-paragraph')).toBe('3')
  })

  test("sets its reading in the reader layout's type scale", () => {
    const layout = computed(() =>
      readerLayout({ width: 1000, height: 800, screen: 'lg', text_size: 'large' })
    )
    const wrapper = ReaderParagraph.mount({
      shallow: true,
      props: { words: WORDS, paragraphIndex: 0 },
      global: { provide: { [readerLayoutKey]: layout } }
    })

    const reading = wrapper.first_reading
    expect(reading.reading.classes()).toContain('text-lg')
    expect(reading.reading_inset.classes()).toContain('-mx-[0.2em]')
  })
})
