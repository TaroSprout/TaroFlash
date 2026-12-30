import { describe, test, expect } from 'vite-plus/test'
import { readInlineWidth } from '@/layout-context/measurers/inline-width'

describe('readInlineWidth', () => {
  test.each([
    ['rounds a part pixel up', 156.2, 157],
    ['keeps a whole width', 156, 156]
  ])('%s', (_, width, expected) => {
    const el = document.createElement('span')
    el.getBoundingClientRect = () => ({ width })

    expect(readInlineWidth(el)).toBe(expected)
  })
})
