import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { useTrackWindow } from '@/views/study-session/session-score/use-track-window'

const layout = vi.hoisted(() => ({ listener: null, unobserve: vi.fn() }))

vi.mock('@/layout-context', async (importOriginal) => ({
  ...(await importOriginal()),
  observeElementSize: vi.fn((el, onSize) => {
    layout.listener = onSize
    return layout.unobserve
  })
}))

const CROWDED = [
  { at: 1, rank: 1 },
  { at: 1.1, rank: 2 }
]

let exposed

function mountWindow(marks, span = 1.25) {
  const Host = defineComponent({
    setup() {
      const frame = useTemplateRef('frame')
      const labels = []

      exposed = useTrackWindow({ frame, labels, marks: () => marks, span: () => span })

      return () =>
        h(
          'div',
          { ref: 'frame' },
          marks.map((_, index) =>
            h('span', {
              ref: (el) => {
                if (el) labels[index] = el
              }
            })
          )
        )
    }
  })

  return mount(Host)
}

function widthsAt(width) {
  return vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width)
}

beforeEach(() => {
  layout.listener = null
  layout.unobserve.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useTrackWindow', () => {
  test('shows the whole span and leaves the frame unwatched without marks', () => {
    mountWindow([], 2)

    expect(exposed.window_style.value).toEqual({
      '--track-from': 0,
      '--track-to': 2,
      '--track-span': 2
    })
    expect(layout.listener).toBeNull()
  })

  test('crops the left of the window once it measures a crowded tail', async () => {
    widthsAt(40)
    mountWindow(CROWDED)
    await nextTick()

    expect(exposed.track_window.value.from).toBeCloseTo(0.75)
    expect(exposed.track_window.value.to).toBe(1.25)
  })

  test('hides a label by its rank only where the window could not clear it', async () => {
    widthsAt(40)
    mountWindow(CROWDED)
    await nextTick()

    expect(exposed.blockers.value).toEqual([null, 0])
  })

  test('keeps every label once a wider frame clears them at the full span', async () => {
    const width = widthsAt(40)
    mountWindow(CROWDED)
    await nextTick()

    width.mockImplementation(function () {
      return this.tagName === 'SPAN' ? 40 : 1000
    })
    layout.listener()

    expect(exposed.track_window.value.from).toBe(0)
    expect(exposed.blockers.value).toEqual([null, null])
  })

  test('stops watching the frame on unmount', () => {
    widthsAt(40)
    const wrapper = mountWindow(CROWDED)

    wrapper.unmount()

    expect(layout.unobserve).toHaveBeenCalledTimes(1)
  })
})
