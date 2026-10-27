import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'

const platform = vi.hoisted(() => ({ native: false }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform.native },
  registerPlugin: vi.fn(() => ({}))
}))

let fresh = 0

async function load(native) {
  platform.native = native
  return import(/* @vite-ignore */ `/src/platform/safe-area.ts?fresh=${++fresh}`)
}

function makeViewport(height, offsetTop = 0) {
  const viewport = new EventTarget()
  viewport.height = height
  viewport.offsetTop = offsetTop
  return viewport
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('bottomChromeCover on the web', () => {
  let viewport
  let stop

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('innerHeight', 800)
    viewport = makeViewport(800)
    vi.stubGlobal('visualViewport', viewport)
  })

  afterEach(() => {
    stop?.()
    stop = undefined
  })

  test('reports uncovered when the visual viewport fills the window', async () => {
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    stop = bottomChromeCover(listener)
    expect(listener.mock.calls).toEqual([[false]])
  })

  test('reports covered when chrome leaves a gap at the bottom', async () => {
    viewport.height = 740
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    stop = bottomChromeCover(listener)
    expect(listener.mock.calls).toEqual([[true]])
  })

  test('counts offsetTop toward the visible area', async () => {
    viewport.height = 740
    viewport.offsetTop = 60
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    stop = bottomChromeCover(listener)
    expect(listener.mock.calls).toEqual([[false]])
  })

  test('ignores a gap within the threshold', async () => {
    viewport.height = 790
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    stop = bottomChromeCover(listener)
    expect(listener.mock.calls).toEqual([[false]])
  })

  test('re-measures after a debounced resize', async () => {
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    stop = bottomChromeCover(listener)

    viewport.height = 740
    viewport.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(119)
    expect(listener.mock.calls).toEqual([[false]])

    vi.advanceTimersByTime(1)
    expect(listener.mock.calls).toEqual([[false], [true]])
  })

  test('re-measures after a debounced scroll', async () => {
    viewport.height = 740
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    stop = bottomChromeCover(listener)

    viewport.offsetTop = 60
    viewport.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(120)

    expect(listener.mock.calls).toEqual([[true], [false]])
  })

  test('does nothing without a visualViewport', async () => {
    vi.stubGlobal('visualViewport', undefined)
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()

    stop = bottomChromeCover(listener)
    vi.advanceTimersByTime(120)
    stop()
    stop = undefined

    expect(listener).not.toHaveBeenCalled()
  })

  test('stops measuring once unsubscribed', async () => {
    const { bottomChromeCover } = await load(false)
    const listener = vi.fn()
    bottomChromeCover(listener)()

    viewport.height = 740
    viewport.dispatchEvent(new Event('resize'))
    vi.advanceTimersByTime(120)

    expect(listener.mock.calls).toEqual([[false]])
  })
})

describe('bottomChromeCover in the app', () => {
  test('reports uncovered even with a viewport gap', async () => {
    vi.stubGlobal('innerHeight', 800)
    vi.stubGlobal('visualViewport', makeViewport(600))
    const { bottomChromeCover } = await load(true)
    const listener = vi.fn()

    bottomChromeCover(listener)()

    expect(listener.mock.calls).toEqual([[false]])
  })
})
