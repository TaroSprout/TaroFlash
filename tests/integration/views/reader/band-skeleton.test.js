import { describe, test, expect } from 'vite-plus/test'
import { BAND_SKELETON_H } from '@/views/reader/band-skeleton.vue'
import { BandSkeleton } from '@tests/support/views/reader/sections/band-skeleton/band-skeleton'

describe('BandSkeleton', () => {
  test('takes the height it tells the page skeleton it reserves', () => {
    const wrapper = BandSkeleton.mount()

    expect(wrapper.root.element.style.height).toBe(`${BAND_SKELETON_H}px`)
  })

  test('draws three lines of translation, the last short', () => {
    const lines = BandSkeleton.mount().lines

    expect(lines.map((line) => line.element.style.width)).toEqual(['100%', '100%', '64%'])
  })
})
