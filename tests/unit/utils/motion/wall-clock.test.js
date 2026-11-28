import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { onWallClock, wallSeconds } from '@/utils/motion/wall-clock'

afterEach(() => {
  gsap.globalTimeline.timeScale(1)
  gsap.globalTimeline.clear()
})

describe('onWallClock', () => {
  test('cancels the global tier time scale so the animation runs on real seconds', () => {
    gsap.globalTimeline.timeScale(2)

    const tween = gsap.to({}, { duration: 1 })
    const hold = onWallClock(tween)

    expect(hold.timeScale()).toBe(0.5)
  })

  test('returns the same animation it was handed', () => {
    const hold = gsap.to({}, { duration: 1 })

    expect(onWallClock(hold)).toBe(hold)
  })
})

describe('wallSeconds', () => {
  test('converts real seconds into timeline seconds under the global tier time scale', () => {
    gsap.globalTimeline.timeScale(2)

    expect(wallSeconds(1.4)).toBeCloseTo(2.8)
  })
})
