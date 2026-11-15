import { describe, test, expect } from 'vite-plus/test'
import { createGeometryCache } from '@/views/reader/composables/geometry-cache'

function paragraph(index, { translation, words } = {}) {
  return {
    index,
    sentence: '',
    start: 0,
    end: 0,
    translation,
    words: words ?? [{ index: 0, display: `w${index}`, start: 0 }]
  }
}

function geometry(tag) {
  return { tag }
}

describe('createGeometryCache', () => {
  describe('fromCache', () => {
    test('is empty for a layout key that was never remembered', () => {
      const cache = createGeometryCache()

      expect(cache.fromCache('600', [paragraph(0)]).size).toBe(0)
    })

    test('maps remembered paragraphs by their position in the given list', () => {
      const cache = createGeometryCache()
      const a = paragraph(0)
      const b = paragraph(1)
      cache.remember('600', b, geometry('b'))

      const map = cache.fromCache('600', [a, b])

      expect([...map.keys()]).toEqual([1])
      expect(map.get(1)).toEqual(geometry('b'))
    })

    test('keeps layouts apart', () => {
      const cache = createGeometryCache()
      const a = paragraph(0)
      cache.remember('600', a, geometry('wide'))

      expect(cache.fromCache('400', [a]).size).toBe(0)
    })

    test('a distinct paragraph object with the same content hits the same entry', () => {
      const cache = createGeometryCache()
      cache.remember('600', paragraph(0), geometry('a'))

      expect(cache.fromCache('600', [paragraph(0)]).get(0)).toEqual(geometry('a'))
    })

    test.each([
      ['index', paragraph(1)],
      ['translation', paragraph(0, { translation: 'hello' })],
      ['word display', paragraph(0, { words: [{ index: 0, display: 'other', start: 0 }] })],
      [
        'word reading',
        paragraph(0, { words: [{ index: 0, display: 'w0', reading: 'x', start: 0 }] })
      ],
      ['word index', paragraph(0, { words: [{ index: 4, display: 'w0', start: 0 }] })]
    ])('a changed %s misses the cache', (_label, changed) => {
      const cache = createGeometryCache()
      cache.remember('600', paragraph(0), geometry('a'))

      expect(cache.fromCache('600', [changed]).size).toBe(0)
    })
  })

  describe('prune', () => {
    test('drops geometry for paragraphs no longer in play, in every layout', () => {
      const cache = createGeometryCache()
      const kept = paragraph(0)
      const gone = paragraph(1)
      cache.remember('600', kept, geometry('kept-wide'))
      cache.remember('600', gone, geometry('gone-wide'))
      cache.remember('400', kept, geometry('kept-narrow'))
      cache.remember('400', gone, geometry('gone-narrow'))

      cache.prune([kept])

      expect([...cache.fromCache('600', [kept, gone]).keys()]).toEqual([0])
      expect([...cache.fromCache('400', [kept, gone]).keys()]).toEqual([0])
    })

    test('keeps everything when every paragraph is still live', () => {
      const cache = createGeometryCache()
      const a = paragraph(0)
      const b = paragraph(1)
      cache.remember('600', a, geometry('a'))
      cache.remember('600', b, geometry('b'))

      cache.prune([a, b])

      expect(cache.fromCache('600', [a, b]).size).toBe(2)
    })

    test('pruning to nothing empties the cache', () => {
      const cache = createGeometryCache()
      const a = paragraph(0)
      cache.remember('600', a, geometry('a'))

      cache.prune([])

      expect(cache.fromCache('600', [a]).size).toBe(0)
    })

    test('a paragraph whose content changed is treated as stale', () => {
      const cache = createGeometryCache()
      cache.remember('600', paragraph(0), geometry('old'))

      cache.prune([paragraph(0, { translation: 'new' })])

      expect(cache.fromCache('600', [paragraph(0)]).size).toBe(0)
    })

    test('leaves the gap cache alone', () => {
      const cache = createGeometryCache()
      cache.rememberGap('600', 12)

      cache.prune([])

      expect(cache.gapOf('600')).toBe(12)
    })
  })

  describe('gap cache', () => {
    test('defaults to 0 for an unseen layout', () => {
      expect(createGeometryCache().gapOf('600')).toBe(0)
    })

    test('returns the remembered gap per layout', () => {
      const cache = createGeometryCache()
      cache.rememberGap('600', 12)
      cache.rememberGap('400', 8)

      expect(cache.gapOf('600')).toBe(12)
      expect(cache.gapOf('400')).toBe(8)
    })

    test('a later value replaces the earlier one', () => {
      const cache = createGeometryCache()
      cache.rememberGap('600', 12)
      cache.rememberGap('600', 20)

      expect(cache.gapOf('600')).toBe(20)
    })

    test('a remembered zero is kept, not treated as absent', () => {
      const cache = createGeometryCache()
      cache.rememberGap('600', 0)

      expect(cache.gapOf('600')).toBe(0)
    })

    test('separate caches do not share gaps', () => {
      const first = createGeometryCache()
      first.rememberGap('600', 12)

      expect(createGeometryCache().gapOf('600')).toBe(0)
    })
  })
})
