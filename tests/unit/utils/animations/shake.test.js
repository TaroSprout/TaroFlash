import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'

const { mockUseMotionStore } = vi.hoisted(() => ({
  mockUseMotionStore: vi.fn(() => ({ quiet: false }))
}))
vi.mock('@/stores/motion', () => ({ useMotionStore: mockUseMotionStore }))

import { shake } from '@/utils/animations/shake'

function el() {
  return document.createElement('div')
}

function shakeTweens(element) {
  return gsap.getTweensOf(element).filter((tween) => tween.duration() > 0)
}

beforeEach(() => {
  mockUseMotionStore.mockReturnValue({ quiet: false })
})

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('shake — full motion', () => {
  test('rattles the element side to side then back to rest', () => {
    const element = el()

    shake(element)

    const xs = shakeTweens(element).map((tween) => tween.vars.x)
    expect(xs).toEqual([-6, 6, -6, 0])
  })

  test('resolves once the rattle completes and hands the transform back', async () => {
    const element = el()
    const promise = shake(element)

    gsap.getTweensOf(element)[0].parent.progress(1)

    await expect(promise).resolves.toBeUndefined()
    expect(element.style.transform).toBe('')
  })
})

describe('shake — stretched', () => {
  test('stretches every step of the rattle by the given factor', () => {
    const element = el()

    shake(element, { stretch: 1.5 })

    for (const tween of shakeTweens(element)) expect(tween.duration()).toBeCloseTo(0.12)
  })
})

describe('shake — the quiet motion policy', () => {
  test('resolves immediately without animating when motion is quiet', async () => {
    mockUseMotionStore.mockReturnValue({ quiet: true })
    const element = el()

    await expect(shake(element)).resolves.toBeUndefined()
    expect(gsap.getTweensOf(element)).toHaveLength(0)
  })
})
