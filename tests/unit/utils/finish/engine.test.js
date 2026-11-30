import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { fakeHost, stubCanvasContexts, stubTokens, surfaceInput } from './fakes'

let engine
let rig
let contexts

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  contexts = stubCanvasContexts()
  stubTokens()
  engine = await import('@/utils/finish')
  rig = fakeHost()
  engine.configureFinishEngine({ host: rig.host, live: 4, resident: 24, reduced_motion: false })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function drawCount() {
  return rig.canvases[0].gl.drawArrays.mock.calls.length
}

function runFrames(count, start = 0) {
  for (let i = 0; i < count; i++) rig.frame(start + i * 16)
}

describe('createSurface', () => {
  test('wakes on creation and draws every pass on the first frame', () => {
    engine.createSurface(surfaceInput('holo'))

    rig.frame(0)

    expect(drawCount()).toBe(4)
  })

  test('refuses surfaces past the resident budget', () => {
    engine.configureFinishEngine({ resident: 1 })

    expect(engine.createSurface(surfaceInput())).not.toBeNull()
    expect(engine.createSurface(surfaceInput())).toBeNull()
  })

  test('is unavailable on a zero resident budget', () => {
    engine.configureFinishEngine({ resident: 0 })

    expect(engine.finishEngineAvailable()).toBe(false)
    expect(engine.createSurface(surfaceInput())).toBeNull()
  })

  test('is unavailable when no WebGL context opens', () => {
    rig.host.createCanvas.mockReturnValue(null)
    rig.host.createCanvas.mockClear()

    expect(engine.finishEngineAvailable()).toBe(false)
  })
})

describe('sleep and wake', () => {
  test('sleeps after an idle surface draws one frame', () => {
    engine.createSurface(surfaceInput())

    rig.frame(0)

    expect(rig.pending()).toBe(0)
  })

  test('stays awake through the sweep, then sleeps', () => {
    const surface = engine.createSurface(surfaceInput())
    rig.frame(0)

    surface.sweep(true)
    runFrames(10, 100)

    expect(rig.pending()).toBe(1)

    runFrames(200, 2000)

    expect(rig.pending()).toBe(0)
  })

  test('wakes on pointer moves and settles back to sleep after release', () => {
    const surface = engine.createSurface(surfaceInput())
    rig.frame(0)

    surface.point(0.9, 0.1)

    expect(rig.pending()).toBe(1)

    surface.release()
    runFrames(400, 16)

    expect(rig.pending()).toBe(0)
  })

  test('wakes every surface on window resize', () => {
    engine.createSurface(surfaceInput())
    rig.frame(0)

    window.dispatchEvent(new Event('resize'))

    expect(rig.pending()).toBe(1)
  })
})

describe('reduced motion', () => {
  test('draws one still frame then sleeps, even mid-sweep', () => {
    engine.configureFinishEngine({ reduced_motion: true })
    const surface = engine.createSurface(surfaceInput())
    surface.sweep(true)

    rig.frame(0)

    expect(drawCount()).toBe(2)
    expect(rig.pending()).toBe(0)
  })

  test('ignores pointer moves', () => {
    engine.configureFinishEngine({ reduced_motion: true })
    const surface = engine.createSurface(surfaceInput())
    rig.frame(0)

    surface.point(0.2, 0.2)

    expect(rig.pending()).toBe(0)
  })
})

describe('live budget', () => {
  test('draws hovered, then sweeping, before settling surfaces', () => {
    engine.configureFinishEngine({ live: 2 })
    const settling = surfaceInput()
    const sweeping = engine.createSurface(surfaceInput())
    engine.createSurface(settling)
    const hovered = engine.createSurface(surfaceInput())
    sweeping.sweep(true)
    hovered.point(0.3, 0.3)

    rig.frame(0)

    const { context } = contexts.get(settling.canvases.base)

    expect(drawCount()).toBe(4)
    expect(context.drawImage).not.toHaveBeenCalled()
  })
})

describe('dispose', () => {
  test('zeroes the canvases and tears the context down after the idle grace', () => {
    const input = surfaceInput()
    const surface = engine.createSurface(input)
    rig.frame(0)

    surface.dispose()

    expect(input.canvases.base.width).toBe(0)
    expect(rig.canvases[0].gl.loseContext).not.toHaveBeenCalled()

    vi.advanceTimersByTime(10_000)

    expect(rig.canvases[0].gl.loseContext).toHaveBeenCalled()
  })

  test('a new surface inside the grace keeps the context', () => {
    engine.createSurface(surfaceInput()).dispose()
    vi.advanceTimersByTime(5000)

    engine.createSurface(surfaceInput())
    vi.advanceTimersByTime(10_000)

    expect(rig.canvases[0].gl.loseContext).not.toHaveBeenCalled()
  })
})

describe('refresh', () => {
  test('falls back when the tokens stop parsing', () => {
    const onFallback = vi.fn()
    const surface = engine.createSurface(surfaceInput('plain', { onFallback }))
    stubTokens({ '--finish-base': 'transparent' })

    surface.refresh()

    expect(onFallback).toHaveBeenCalledTimes(1)
  })
})

describe('shader failure', () => {
  test('throws in dev when a program fails to compile', async () => {
    vi.stubEnv('DEV', true)
    const failing = fakeHost({ compiles: false })
    engine.configureFinishEngine({ host: failing.host })
    engine.createSurface(surfaceInput())

    expect(() => failing.frame(0)).toThrow(/failed to compile/)
    vi.unstubAllEnvs()
  })

  test('falls back quietly in production', () => {
    vi.stubEnv('DEV', false)
    const onFallback = vi.fn()
    const failing = fakeHost({ compiles: false })
    engine.configureFinishEngine({ host: failing.host })
    engine.createSurface(surfaceInput('plain', { onFallback }))

    failing.frame(0)

    expect(onFallback).toHaveBeenCalledTimes(1)
    vi.unstubAllEnvs()
  })
})
