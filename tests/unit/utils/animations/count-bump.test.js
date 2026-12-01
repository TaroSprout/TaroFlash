import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { bumpCount } from '@/utils/animations/count-bump'

function scaleTweens(timeline) {
  return timeline.getChildren().filter((child) => child.duration() > 0)
}

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('bumpCount', () => {
  test('swells to 1.15 then settles back to 1 with no overshoot', () => {
    const timeline = bumpCount(document.createElement('div'), vi.fn())

    const steps = scaleTweens(timeline).map((tween) => [tween.vars.scale, tween.duration()])

    expect(steps).toEqual([
      [1.15, 0.07],
      [1, 0.11]
    ])
  })

  test('swaps the number at the peak', () => {
    const onPeak = vi.fn()
    const timeline = bumpCount(document.createElement('div'), onPeak)

    timeline.progress(0.06 / timeline.duration())
    expect(onPeak).not.toHaveBeenCalled()

    timeline.progress(0.08 / timeline.duration())
    expect(onPeak).toHaveBeenCalledOnce()
  })

  test('hands the transform back once it lands', () => {
    const el = document.createElement('div')
    const timeline = bumpCount(el, vi.fn())

    timeline.progress(0.5)
    expect(el.style.transform).not.toBe('')

    timeline.progress(1)
    expect(el.style.transform).toBe('')
  })
})
