import { describe, test, expect, afterEach } from 'vite-plus/test'
import {
  wordEl,
  wordBaseEl,
  wordIndexAt,
  rangeText,
  orderedRange,
  unionRects,
  padBox,
  lineBoxes
} from '@/composables/audio-reader/word-geometry'

let originalElementFromPoint = null

afterEach(() => {
  if (originalElementFromPoint !== null) {
    document.elementFromPoint = originalElementFromPoint
    originalElementFromPoint = null
  }
})

function stubElementFromPoint(fn) {
  originalElementFromPoint = document.elementFromPoint
  document.elementFromPoint = fn
}

function buildContent(words) {
  const content = document.createElement('div')
  for (const { index, text, base } of words) {
    const el = document.createElement('span')
    el.setAttribute('data-word-index', String(index))
    if (text !== undefined) el.setAttribute('data-word-text', text)
    if (base) {
      const base_el = document.createElement('span')
      base_el.setAttribute('data-word-base', '')
      el.appendChild(base_el)
    }
    content.appendChild(el)
  }
  return content
}

describe('word-geometry', () => {
  describe('wordEl', () => {
    test('finds the element carrying the index', () => {
      const content = buildContent([{ index: 3 }, { index: 4 }])

      expect(wordEl(content, 4)).toBe(content.children[1])
    })

    test('returns null for a missing index', () => {
      expect(wordEl(buildContent([{ index: 1 }]), 9)).toBeNull()
    })

    test('returns null without a content element', () => {
      expect(wordEl(null, 1)).toBeNull()
    })
  })

  describe('wordBaseEl', () => {
    test('returns the base-text element when the word has one', () => {
      const content = buildContent([{ index: 1, base: true }])

      expect(wordBaseEl(content, 1)).toBe(content.querySelector('[data-word-base]'))
    })

    test('falls back to the word element when there is no base marker', () => {
      const content = buildContent([{ index: 1 }])

      expect(wordBaseEl(content, 1)).toBe(content.children[0])
    })

    test('returns null when the word is missing', () => {
      expect(wordBaseEl(buildContent([]), 1)).toBeNull()
    })
  })

  describe('wordIndexAt', () => {
    test('returns the index of the word under the point', () => {
      const content = buildContent([{ index: 7, base: true }])
      document.body.appendChild(content)
      stubElementFromPoint(() => content.querySelector('[data-word-base]'))

      expect(wordIndexAt(content, 1, 1)).toBe(7)

      content.remove()
    })

    test('returns null when nothing is under the point', () => {
      stubElementFromPoint(() => null)

      expect(wordIndexAt(buildContent([{ index: 1 }]), 1, 1)).toBeNull()
    })

    test('returns null when the element under the point has no word ancestor', () => {
      const content = buildContent([{ index: 1 }])
      stubElementFromPoint(() => content)

      expect(wordIndexAt(content, 1, 1)).toBeNull()
    })

    test('returns null for a word outside this content', () => {
      const content = buildContent([{ index: 1 }])
      const other = buildContent([{ index: 2 }])
      stubElementFromPoint(() => other.children[0])

      expect(wordIndexAt(content, 1, 1)).toBeNull()
    })

    test('returns null without a content element', () => {
      const other = buildContent([{ index: 2 }])
      stubElementFromPoint(() => other.children[0])

      expect(wordIndexAt(null, 1, 1)).toBeNull()
    })
  })

  describe('rangeText', () => {
    test('joins each word text across the inclusive range', () => {
      const content = buildContent([
        { index: 0, text: 'a' },
        { index: 1, text: 'b' },
        { index: 2, text: 'c' },
        { index: 3, text: 'd' }
      ])

      expect(rangeText(content, { lo: 1, hi: 3 })).toBe('bcd')
    })

    test('a single-word range returns that word text', () => {
      const content = buildContent([{ index: 5, text: 'solo' }])

      expect(rangeText(content, { lo: 5, hi: 5 })).toBe('solo')
    })

    test('skips words that are missing or carry no text', () => {
      const content = buildContent([{ index: 0, text: 'a' }, { index: 1 }, { index: 3, text: 'd' }])

      expect(rangeText(content, { lo: 0, hi: 3 })).toBe('ad')
    })

    test('returns an empty string without a content element', () => {
      expect(rangeText(null, { lo: 0, hi: 2 })).toBe('')
    })
  })

  describe('orderedRange', () => {
    test('keeps an ascending pair as is', () => {
      expect(orderedRange(2, 5)).toEqual({ lo: 2, hi: 5 })
    })

    test('swaps a descending pair', () => {
      expect(orderedRange(5, 2)).toEqual({ lo: 2, hi: 5 })
    })

    test('an equal pair collapses to one word', () => {
      expect(orderedRange(4, 4)).toEqual({ lo: 4, hi: 4 })
    })
  })

  describe('unionRects', () => {
    test('returns null for no rects', () => {
      expect(unionRects([])).toBeNull()
    })

    test('a single rect is returned unchanged', () => {
      const rect = new DOMRect(10, 20, 30, 40)

      expect(unionRects([rect])).toBe(rect)
    })

    test('spans the bounding box of every rect', () => {
      const box = unionRects([
        new DOMRect(10, 10, 20, 10),
        new DOMRect(50, 40, 10, 10),
        new DOMRect(0, 20, 5, 5)
      ])

      expect(box).toMatchObject({ left: 0, top: 10, right: 60, bottom: 50, width: 60, height: 40 })
    })
  })

  describe('padBox', () => {
    test('maps the rect into the base coordinate space and pads it', () => {
      const box = padBox(new DOMRect(100, 200, 500, 500), new DOMRect(110, 230, 40, 16))

      expect(box).toEqual({ left: 7, top: 28, width: 46, height: 20 })
    })
  })

  describe('lineBoxes', () => {
    const base = new DOMRect(0, 0, 500, 500)

    test('returns nothing for no rects', () => {
      expect(lineBoxes(base, [])).toEqual([])
    })

    test('rects on one visual line merge into a single padded box', () => {
      const boxes = lineBoxes(base, [new DOMRect(10, 20, 30, 16), new DOMRect(50, 21, 40, 16)])

      expect(boxes).toEqual([{ left: 7, top: 18, width: 86, height: 21 }])
    })

    test('rects more than a line-snap apart become separate boxes ordered top to bottom', () => {
      const boxes = lineBoxes(base, [new DOMRect(10, 60, 30, 16), new DOMRect(10, 20, 30, 16)])

      expect(boxes).toEqual([
        { left: 7, top: 18, width: 36, height: 20 },
        { left: 7, top: 58, width: 36, height: 20 }
      ])
    })

    test('offsets every box by the base origin', () => {
      const boxes = lineBoxes(new DOMRect(100, 50, 500, 500), [new DOMRect(110, 70, 30, 16)])

      expect(boxes).toEqual([{ left: 7, top: 18, width: 36, height: 20 }])
    })

    test('a taller rect on the same line widens the box vertically', () => {
      const boxes = lineBoxes(base, [new DOMRect(10, 20, 30, 10), new DOMRect(50, 19, 30, 24)])

      expect(boxes).toEqual([{ left: 7, top: 17, width: 76, height: 28 }])
    })
  })
})
