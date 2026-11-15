import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createApp, nextTick, ref, shallowRef } from 'vue'

const { mockTakeSnapshot, mockRevealSnapshot, mockScaleSnapshot } = vi.hoisted(() => ({
  mockTakeSnapshot: vi.fn(() => document.createElement('div')),
  mockScaleSnapshot: vi.fn(),
  mockRevealSnapshot: vi.fn(() => Promise.resolve())
}))

const { column } = vi.hoisted(() => ({ column: { width: null, useColumnWidth: null } }))

vi.mock('@/composables/ui/column-width', () => ({
  useColumnWidth: (...args) => column.useColumnWidth(...args)
}))

vi.mock('@/utils/animations/reader-freeze', () => ({
  takeSnapshot: mockTakeSnapshot,
  scaleSnapshot: mockScaleSnapshot,
  revealSnapshot: mockRevealSnapshot
}))

const { useResizeFreeze } = await import('@/views/reader/composables/resize-freeze')
const { useReaderPhase } = await import('@/views/reader/composables/reader-phase')

class FakeResizeObserver {
  constructor(cb) {
    this.cb = cb
    this.disconnected = false
    FakeResizeObserver.instances.push(this)
  }
  observe() {}
  unobserve() {}
  disconnect() {
    this.disconnected = true
  }
}
FakeResizeObserver.instances = []

let app = null

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((cb) => {
      cb()
      return 0
    })
  )
  FakeResizeObserver.instances = []
  column.width = ref(0)
  column.useColumnWidth = vi.fn(() => ({ width: column.width }))
})

afterEach(() => {
  app?.unmount()
  app = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

function makeEl(width, height) {
  const el = document.createElement('div')
  Object.defineProperty(el, 'clientWidth', { value: width, configurable: true })
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true })
  return el
}

async function resizeTo(el, width, height = el.clientHeight) {
  column.width.value = width
  Object.defineProperty(el, 'clientHeight', { value: height, configurable: true })
  await nextTick()
  FakeResizeObserver.instances.at(-1).cb()
}

function withResizeFreeze({ viewport_el, ready = ref(true), loaded = ref(true) } = {}) {
  let result
  const viewport = shallowRef(viewport_el === undefined ? makeEl(0, 0) : viewport_el)
  column.width.value = viewport.value?.clientWidth ?? 0
  const layer = document.createElement('div')

  const host = createApp({
    setup() {
      result = useResizeFreeze({ viewport, layers: () => [layer, null], phase: () => phase.value })
      const phase = useReaderPhase({
        loaded,
        laid_out: ready,
        resize: result.stage,
        moving: false
      })
      result.phase = phase
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  return { ...result, viewport, layer, ready, loaded }
}

describe('useResizeFreeze', () => {
  test('reads the width from the reader column of the viewport', () => {
    const { viewport } = withResizeFreeze({ viewport_el: makeEl(500, 800) })

    expect(column.useColumnWidth).toHaveBeenCalledWith(viewport, 'reader')
  })

  test('a change in the column width alone starts a freeze', async () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_width, stage } = withResizeFreeze({ viewport_el })
    FakeResizeObserver.instances.at(-1).cb()

    column.width.value = 640
    await nextTick()

    expect(stage.value).toBe('resizing')
    expect(viewport_width.value).toBe(500)
    expect(mockTakeSnapshot).toHaveBeenCalledOnce()
  })

  test('reacts to a reader width change after mount', async () => {
    const { viewport_width, viewport_height } = withResizeFreeze({ viewport_el: makeEl(500, 800) })

    column.width.value = 640
    await nextTick()

    expect(viewport_width.value).toBe(640)
    expect(viewport_height.value).toBe(800)
  })

  test('a width change before the viewport mounts does nothing', async () => {
    const { viewport_width, viewport_height, stage } = withResizeFreeze({ viewport_el: null })

    column.width.value = 640
    await nextTick()

    expect(viewport_width.value).toBe(0)
    expect(viewport_height.value).toBe(0)
    expect(stage.value).toBe('idle')
    expect(mockTakeSnapshot).not.toHaveBeenCalled()
  })

  test('commits the column width rounded to a whole pixel', () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_width } = withResizeFreeze({ viewport_el })
    column.width.value = 500.4
    FakeResizeObserver.instances.at(-1).cb()

    expect(viewport_width.value).toBe(500)
  })

  test('the first observation commits immediately without a snapshot', () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_width, viewport_height, stage } = withResizeFreeze({ viewport_el })

    FakeResizeObserver.instances.at(-1).cb()

    expect(viewport_width.value).toBe(500)
    expect(viewport_height.value).toBe(800)
    expect(stage.value).toBe('idle')
    expect(mockTakeSnapshot).not.toHaveBeenCalled()
  })

  test('is a no-op when dimensions are unchanged', () => {
    const viewport_el = makeEl(500, 800)
    const { stage } = withResizeFreeze({ viewport_el })

    FakeResizeObserver.instances.at(-1).cb()
    FakeResizeObserver.instances.at(-1).cb()

    expect(stage.value).toBe('idle')
    expect(mockTakeSnapshot).not.toHaveBeenCalled()
  })

  test('while loading, a resize commits at once with no snapshot over the skeleton', async () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_width, viewport_height, stage, phase } = withResizeFreeze({
      viewport_el,
      loaded: ref(false)
    })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 600, 700)

    expect(viewport_width.value).toBe(600)
    expect(viewport_height.value).toBe(700)
    expect(stage.value).toBe('idle')
    expect(phase.value).toBe('loading')
    expect(mockTakeSnapshot).not.toHaveBeenCalled()
  })

  test('once the lesson is in, a resize freezes again', async () => {
    const viewport_el = makeEl(500, 800)
    const { stage, loaded } = withResizeFreeze({ viewport_el, loaded: ref(false) })
    FakeResizeObserver.instances.at(-1).cb()
    await resizeTo(viewport_el, 600)

    loaded.value = true
    await resizeTo(viewport_el, 700)

    expect(stage.value).toBe('resizing')
    expect(mockTakeSnapshot).toHaveBeenCalledOnce()
  })

  test('snapshots the shown layers at the first change and holds the old size', async () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_width, stage, layer } = withResizeFreeze({ viewport_el })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 600)

    expect(stage.value).toBe('resizing')
    expect(viewport_width.value).toBe(500)
    expect(mockTakeSnapshot).toHaveBeenCalledWith(viewport_el, [layer], { width: 500, height: 800 })
  })

  test('a drag snapshots once and commits the last size once still', async () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_width, stage } = withResizeFreeze({ viewport_el })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 600)
    vi.advanceTimersByTime(250)
    await resizeTo(viewport_el, 700)
    vi.advanceTimersByTime(250)
    expect(viewport_width.value).toBe(500)
    expect(mockScaleSnapshot).toHaveBeenLastCalledWith(expect.any(HTMLElement), 1.4, 1)

    vi.advanceTimersByTime(50)
    await flushPromises()

    expect(mockTakeSnapshot).toHaveBeenCalledOnce()
    expect(viewport_width.value).toBe(700)
    expect(stage.value).toBe('idle')
    expect(mockRevealSnapshot).toHaveBeenCalledOnce()
  })

  test('a height change goes the same way', async () => {
    const viewport_el = makeEl(500, 800)
    const { viewport_height } = withResizeFreeze({ viewport_el })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 500, 900)
    expect(mockTakeSnapshot).toHaveBeenCalledOnce()

    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(viewport_height.value).toBe(900)
    expect(mockRevealSnapshot).toHaveBeenCalledOnce()
  })

  test('keeps the snapshot until the new layout is ready', async () => {
    const viewport_el = makeEl(500, 800)
    const ready = ref(true)
    const { viewport_width, stage } = withResizeFreeze({ viewport_el, ready })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 600)
    // The new size reflows the spread, which is not laid out again until it measures.
    ready.value = false
    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(viewport_width.value).toBe(600)
    expect(stage.value).toBe('committed')
    expect(mockRevealSnapshot).not.toHaveBeenCalled()

    ready.value = true
    await flushPromises()

    expect(stage.value).toBe('idle')
    expect(mockRevealSnapshot).toHaveBeenCalledOnce()
  })

  test('a layout ready before the size commits does not reveal early', async () => {
    const viewport_el = makeEl(500, 800)
    const ready = ref(true)
    const { stage } = withResizeFreeze({ viewport_el, ready })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 600)
    await flushPromises()

    expect(stage.value).toBe('resizing')
    expect(mockRevealSnapshot).not.toHaveBeenCalled()
  })

  test('settles the phase from the first change until the new layout is ready', async () => {
    const viewport_el = makeEl(500, 800)
    const ready = ref(true)
    const { phase } = withResizeFreeze({ viewport_el, ready })
    FakeResizeObserver.instances.at(-1).cb()
    expect(phase.value).toBe('ready')

    await resizeTo(viewport_el, 600)
    expect(phase.value).toBe('settling')

    ready.value = false
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(phase.value).toBe('settling')

    ready.value = true
    await flushPromises()
    expect(phase.value).toBe('ready')
  })

  test('a change during the commit frame keeps resizing', async () => {
    const viewport_el = makeEl(500, 800)
    let frame
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb) => {
        frame = cb
        return 0
      })
    )
    const { stage } = withResizeFreeze({ viewport_el })
    FakeResizeObserver.instances.at(-1).cb()

    await resizeTo(viewport_el, 600)
    vi.advanceTimersByTime(300)
    await flushPromises()
    await resizeTo(viewport_el, 700)
    frame()
    await flushPromises()

    expect(stage.value).toBe('resizing')
    expect(mockRevealSnapshot).not.toHaveBeenCalled()
  })

  test('disconnects the observer and clears the pending timer on unmount', async () => {
    const viewport_el = makeEl(500, 800)
    withResizeFreeze({ viewport_el })
    const observer = FakeResizeObserver.instances.at(-1)

    observer.cb()
    await resizeTo(viewport_el, 600)

    app.unmount()
    app = null

    expect(observer.disconnected).toBe(true)
    expect(() => vi.advanceTimersByTime(1000)).not.toThrow()
  })
})
