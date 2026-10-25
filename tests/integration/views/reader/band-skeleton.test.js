import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import BandSkeleton, { BAND_SKELETON_H } from '@/views/reader/band-skeleton.vue'

describe('BandSkeleton', () => {
  test('takes the height it tells the page skeleton it reserves', () => {
    const wrapper = mount(BandSkeleton)

    expect(wrapper.find('[data-testid="band-skeleton"]').element.style.height).toBe(
      `${BAND_SKELETON_H}px`
    )
  })

  test('draws three lines of translation, the last short', () => {
    const lines = mount(BandSkeleton).findAll('[data-testid="band-skeleton__line"]')

    expect(lines.map((line) => line.element.style.width)).toEqual(['100%', '100%', '64%'])
  })
})
