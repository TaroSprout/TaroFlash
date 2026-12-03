import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { nextTick, reactive } from 'vue'
import { PerfOverlay } from '@tests/support/components/dev/perf-overlay/perf-overlay.js'
import { PERF_BUDGET } from '@/utils/perf/perf-budget'
import '@/styles/main.css'

const mockState = reactive({
  fps: 60,
  droppedFrames: 0,
  onScreenElementCount: 0
})

vi.mock('@/composables/dev/use-perf-overlay', () => ({
  usePerfOverlay: () => ({ state: mockState, budget: PERF_BUDGET })
}))

function resetState() {
  mockState.fps = 60
  mockState.droppedFrames = 0
  mockState.onScreenElementCount = 0
}

beforeEach(resetState)

describe('PerfOverlay', () => {
  test('renders exactly the framerate and elements rows', () => {
    const wrapper = PerfOverlay.mount({ attachTo: document.body })

    expect(wrapper.framerate.exists()).toBe(true)
    expect(wrapper.elements.exists()).toBe(true)
    expect(wrapper.rows.map((row) => row.element)).toEqual([
      wrapper.framerate.element,
      wrapper.elements.element
    ])
    wrapper.unmount()
  })

  test('shows the rounded fps and dropped-frame count in the framerate row', () => {
    mockState.fps = 59.6
    mockState.droppedFrames = 3
    const wrapper = PerfOverlay.mount({ attachTo: document.body })

    expect(wrapper.framerate.text()).toBe('framerate: 60fps · dropped 3')
    wrapper.unmount()
  })

  test('shows the on-screen element count in the elements row', () => {
    mockState.onScreenElementCount = 42
    const wrapper = PerfOverlay.mount({ attachTo: document.body })

    expect(wrapper.elements.text()).toBe('elements: 42')
    wrapper.unmount()
  })

  test('the framerate row reads its default colour while fps sits at or above the warn threshold', async () => {
    const wrapper = PerfOverlay.mount({ attachTo: document.body })

    const framerate = wrapper.framerate.element
    const default_color = getComputedStyle(framerate).color

    mockState.fps = 55
    await nextTick()
    expect(getComputedStyle(framerate).color).toBe(default_color)
    wrapper.unmount()
  })

  test('the framerate row flips to a warn colour, then a distinct danger colour, as fps drops', async () => {
    const wrapper = PerfOverlay.mount({ attachTo: document.body })
    const framerate = wrapper.framerate.element
    const default_color = getComputedStyle(framerate).color

    mockState.fps = 50
    await nextTick()
    const warn_color = getComputedStyle(framerate).color
    expect(warn_color).not.toBe(default_color)

    mockState.fps = 40
    await nextTick()
    const danger_color = getComputedStyle(framerate).color
    expect(danger_color).not.toBe(default_color)
    expect(danger_color).not.toBe(warn_color)
    wrapper.unmount()
  })

  test('the elements row reads its default colour while the on-screen count sits under budget', () => {
    const wrapper = PerfOverlay.mount({ attachTo: document.body })

    const elements = wrapper.elements.element
    const framerate = wrapper.framerate.element
    expect(getComputedStyle(elements).color).toBe(getComputedStyle(framerate).color)
    wrapper.unmount()
  })

  test('the elements row flips to a warn colour, then a distinct danger colour, as the count rises past budget', async () => {
    const wrapper = PerfOverlay.mount({ attachTo: document.body })
    const elements = wrapper.elements.element
    const default_color = getComputedStyle(elements).color

    mockState.onScreenElementCount = Math.ceil(PERF_BUDGET.maxOnScreenElements * 0.5) // ratio 0.5 — warn
    await nextTick()
    const warn_color = getComputedStyle(elements).color
    expect(warn_color).not.toBe(default_color)

    mockState.onScreenElementCount = Math.ceil(PERF_BUDGET.maxOnScreenElements * 0.75) // ratio 0.75 — danger
    await nextTick()
    const danger_color = getComputedStyle(elements).color
    expect(danger_color).not.toBe(default_color)
    expect(danger_color).not.toBe(warn_color)
    wrapper.unmount()
  })
})
