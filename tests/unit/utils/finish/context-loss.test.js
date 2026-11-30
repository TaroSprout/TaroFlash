import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { fakeHost, stubCanvasContexts, stubTokens, surfaceInput } from './fakes'

let engine
let rig
let statuses

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  stubCanvasContexts()
  stubTokens()
  engine = await import('@/utils/finish')
  rig = fakeHost()
  engine.configureFinishEngine({ host: rig.host, live: 4, resident: 24, reduced_motion: false })
  statuses = []
  engine.onEngineStatus((status) => statuses.push(status))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function glCanvas() {
  return rig.canvases[0]
}

function mount(extra) {
  const surface = engine.createSurface(surfaceInput('plain', extra))
  rig.frame(0)
  return surface
}

describe('context loss', () => {
  test('prevents the default so the context can be restored', () => {
    mount()

    const event = glCanvas().fire('webglcontextlost')

    expect(event.preventDefault).toHaveBeenCalled()
    expect(engine.finishEngineStatus()).toBe('lost')
    expect(statuses).toEqual(['lost'])
  })

  test('ignores wakes while lost', () => {
    const surface = mount()
    glCanvas().fire('webglcontextlost')
    const before = glCanvas().gl.drawArrays.mock.calls.length

    surface.point(0.2, 0.2)
    rig.frame(16)

    expect(glCanvas().gl.drawArrays.mock.calls.length).toBe(before)
  })

  test('restore rebuilds and wakes every surface', () => {
    mount()
    glCanvas().fire('webglcontextlost')

    glCanvas().fire('webglcontextrestored')

    expect(engine.finishEngineStatus()).toBe('ready')
    expect(rig.pending()).toBe(1)
  })

  test('no restore within 3s disables the engine and falls every surface back', () => {
    const onFallback = vi.fn()
    mount({ onFallback })
    glCanvas().fire('webglcontextlost')

    vi.advanceTimersByTime(3000)

    expect(engine.finishEngineStatus()).toBe('disabled')
    expect(engine.finishEngineAvailable()).toBe(false)
    expect(onFallback).toHaveBeenCalledTimes(1)
  })

  test('the third loss disables the engine at once', () => {
    mount()

    for (let i = 0; i < 3; i++) {
      glCanvas().fire('webglcontextlost')
      glCanvas().fire('webglcontextrestored')
    }

    expect(statuses.at(-1)).toBe('disabled')
    expect(engine.createSurface(surfaceInput())).toBeNull()
  })

  test('idle teardown does not count as a loss', () => {
    mount().dispose()

    vi.advanceTimersByTime(10_000)

    expect(glCanvas().removeEventListener).toHaveBeenCalledWith(
      'webglcontextlost',
      expect.any(Function)
    )
    expect(statuses).toEqual([])
  })
})
