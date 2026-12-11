import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { burstTarget } from '@/utils/animations/score-target'

afterEach(() => {
  gsap.globalTimeline.clear()
})

function element() {
  const el = document.createElement('span')

  document.body.append(el)

  return el
}

describe('burstTarget', () => {
  test('pulses the mark up and back, clearing its transform at the end', () => {
    const mark = element()
    const burst = burstTarget(mark)

    burst.progress(0.2)

    expect(gsap.getProperty(mark, 'scale')).toBeGreaterThan(1)

    burst.progress(1)

    expect(mark.style.transform).toBe('')
  })

  test('pulses the bar mid-burst and clears its transform at the end', () => {
    const mark = element()
    const bar = element()
    const burst = burstTarget(mark, bar)

    burst.progress(0.2)

    expect(gsap.getProperty(bar, 'scaleY')).toBeGreaterThan(1)

    burst.progress(1)

    expect(bar.style.transform).toBe('')
  })

  test('leaves the bar alone without one', () => {
    const burst = burstTarget(element())

    expect(burst.getChildren()).toHaveLength(3)
  })
})
