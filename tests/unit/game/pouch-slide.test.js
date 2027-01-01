import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { usePouchSlide } from '@/game/pouch-slide'
import { createLayoutContext } from '@/layout-context'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { withSetup } from '@tests/helpers/mount-composable'

const DUO_CLOSED = [466, { right: 84 }, { viewport_height: 678 }]

let report, reportArea, slide, app

function areaDownTo(bottom, { y = 0, seconds = 0.35 } = {}) {
  reportArea({ x: 390, y, width: 68, height: bottom - y }, seconds)
}

function measure([width, insets, extra]) {
  report(measurementOf(width, insets, extra))
}

beforeEach(() => {
  createLayoutContext({
    start: (on_measure, on_chip) => {
      report = on_measure
      reportArea = on_chip
    },
    stop: vi.fn()
  })
  const mounted = withSetup(() => usePouchSlide())
  slide = mounted.result
  app = mounted.app
})

afterEach(() => app.unmount())

describe('usePouchSlide', () => {
  test('is none before the screen is measured', () => {
    expect(slide.value).toEqual({ down: 0, seconds: 0 })
  })

  test('is none on the closed Duo with no area reported', () => {
    measure(DUO_CLOSED)

    expect(slide.value.down).toBe(0)
  })

  test.each([82, 84])('is none while the area ends at its resting %ipx', (bottom) => {
    measure(DUO_CLOSED)
    areaDownTo(bottom)

    expect(slide.value.down).toBe(0)
  })

  test('is how far the area has grown, over iOS’s own time, and goes back', () => {
    measure(DUO_CLOSED)
    expect(slide.value.down).toBe(0)

    areaDownTo(176)
    expect(slide.value).toEqual({ down: 92, seconds: 0.35 })

    areaDownTo(84)
    expect(slide.value.down).toBe(0)
  })

  test('takes half a second when iOS gives no time', () => {
    measure(DUO_CLOSED)
    expect(slide.value.down).toBe(0)

    areaDownTo(176, { seconds: 0 })

    expect(slide.value).toEqual({ down: 92, seconds: 0.5 })
  })

  test('is none for an area at the foot of the sidebar', () => {
    measure(DUO_CLOSED)
    areaDownTo(678, { y: 502 })

    expect(slide.value.down).toBe(0)
  })

  test.each([
    ['a phone', [390, { top: 59 }, { viewport_height: 844 }]],
    ['desktop', [1440, {}, { viewport_height: 900 }]]
  ])('is none on %s', (_, screen) => {
    measure(screen)
    areaDownTo(176)

    expect(slide.value.down).toBe(0)
  })
})
