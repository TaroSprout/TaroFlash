import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { countDown, dipPill, driftFloater } from '@/utils/animations/balance-spend'

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('countDown', () => {
  test('steps from the old balance to the new one in five even steps', () => {
    const onStep = vi.fn()
    const tween = countDown(50, 40, onStep)

    for (const at of [0.1, 0.25, 0.4, 0.6, 0.75, 1]) tween.progress(at)

    expect(onStep.mock.calls.map(([value]) => value)).toEqual([50, 48, 46, 44, 42, 40])
    expect(tween.duration()).toBe(0.35)
  })

  test('only ever shows whole clips', () => {
    const onStep = vi.fn()
    const tween = countDown(10, 7, onStep)

    tween.progress(0.5)

    expect(Number.isInteger(onStep.mock.calls.at(-1)[0])).toBe(true)
  })
})

describe('dipPill', () => {
  test('dips to 0.9 and comes back to 1 without overshooting', () => {
    const timeline = dipPill(document.createElement('div'))

    const steps = timeline
      .getChildren()
      .filter((child) => child.duration() > 0)
      .map((tween) => [tween.vars.scale, tween.vars.ease])

    expect(steps).toEqual([
      [0.9, 'out'],
      [1, 'out']
    ])
    expect(timeline.duration()).toBeCloseTo(0.5)
  })

  test('hands the transform back once it lands', () => {
    const el = document.createElement('div')
    const timeline = dipPill(el)

    timeline.progress(0.2)
    expect(el.style.transform).not.toBe('')

    timeline.progress(1)
    expect(el.style.transform).toBe('')
  })
})

describe('driftFloater', () => {
  test('drifts down 20px while fading out over 0.75s', () => {
    const tween = driftFloater(document.createElement('div'))

    expect(tween.vars).toMatchObject({ y: 20, opacity: 0, duration: 0.75 })
  })

  test('drifts up 20px instead when asked to rise', () => {
    const tween = driftFloater(document.createElement('div'), 'up')

    expect(tween.vars).toMatchObject({ y: -20, opacity: 0, duration: 0.75 })
  })

  test('leaves the floater hidden until the drift starts', () => {
    const el = document.createElement('div')

    driftFloater(el).pause()

    expect(el.style.opacity).toBe('')
  })

  test('hands the floater back to its hidden rest once it lands', () => {
    const el = document.createElement('div')
    const tween = driftFloater(el)

    tween.progress(1)

    expect(el.style.opacity).toBe('')
    expect(el.style.transform).toBe('')
  })
})
