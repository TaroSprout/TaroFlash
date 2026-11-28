import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { cycleCoverCard } from '@/utils/animations/cover-carousel'

afterEach(() => {
  gsap.globalTimeline.timeScale(1)
  gsap.globalTimeline.clear()
})

function holdOf(timeline) {
  return timeline.getChildren()[1]
}

describe('cycleCoverCard', () => {
  test('holds each cover on real seconds, untouched by the tier time scale', () => {
    const el = document.createElement('div')
    const unscaled = holdOf(cycleCoverCard(el, vi.fn())).duration()

    gsap.globalTimeline.timeScale(2)
    const scaled = holdOf(cycleCoverCard(el, vi.fn())).duration()

    expect(scaled).toBeCloseTo(unscaled * 2)
  })
})
