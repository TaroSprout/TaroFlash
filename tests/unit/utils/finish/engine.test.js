import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createFinishEngine } from '@/utils/finish'
import { fakeHost, stubCanvasContexts, stubTokens, surfaceInput, sweepEvent } from './fakes'

let engine
let rig
let contexts

function build(options = {}, host_options) {
  engine?.destroy()
  rig = fakeHost(host_options)
  engine = createFinishEngine({ host: rig.host, live: 4, resident: 24, ...options })
}

beforeEach(() => {
  vi.useFakeTimers()
  contexts = stubCanvasContexts()
  stubTokens()
  build()
})

afterEach(() => {
  engine.destroy()
  engine = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function drawCount() {
  return rig.canvases[0].gl.drawArrays.mock.calls.length
}

function runFrames(count, start = 0) {
  for (let i = 0; i < count; i++) rig.frame(start + i * 16)
}

function startSweep(input, at, name) {
  input.root.dispatchEvent(sweepEvent('animationstart', at, name))
}

function cancelSweep(input, at) {
  input.root.dispatchEvent(sweepEvent('animationcancel', at))
}

describe('createSurface', () => {
  test('wakes on creation and draws every pass on the first frame', () => {
    engine.createSurface(surfaceInput('holo'))

    rig.frame(0)

    expect(drawCount()).toBe(4)
  })

  test('refuses surfaces past the resident budget', () => {
    build({ resident: 1 })

    expect(engine.createSurface(surfaceInput())).not.toBeNull()
    expect(engine.createSurface(surfaceInput())).toBeNull()
  })

  test('is unavailable on a zero resident budget', () => {
    build({ resident: 0 })

    expect(engine.available()).toBe(false)
    expect(engine.createSurface(surfaceInput())).toBeNull()
  })

  test('is unavailable when no WebGL context opens', () => {
    rig.host.createCanvas.mockReturnValue(null)
    rig.host.createCanvas.mockClear()

    expect(engine.available()).toBe(false)
  })
})

describe('sleep and wake', () => {
  test('sleeps after an idle surface draws one frame', () => {
    engine.createSurface(surfaceInput())

    rig.frame(0)

    expect(rig.pending()).toBe(0)
  })

  test('stays awake through the sweep, then sleeps', () => {
    const input = surfaceInput()
    engine.createSurface(input)
    rig.frame(0)

    startSweep(input, 100)
    runFrames(10, 100)

    expect(rig.pending()).toBe(1)

    runFrames(200, 2000)

    expect(rig.pending()).toBe(0)
  })

  test('starts the sweep from an animation bubbling up from inside the face', () => {
    const input = surfaceInput()
    const clock = document.createElement('span')
    input.root.append(clock)
    engine.createSurface(input)
    rig.frame(0)

    clock.dispatchEvent(sweepEvent('animationstart', 100))

    expect(rig.pending()).toBe(1)
  })

  test('ignores other animation names', () => {
    const input = surfaceInput()
    engine.createSurface(input)
    rig.frame(0)

    startSweep(input, 100, 'finish-glide')
    input.root.dispatchEvent(sweepEvent('animationcancel', 100, 'finish-glide'))

    expect(rig.pending()).toBe(0)
  })

  test('a cancel mid-sweep returns to rest', () => {
    const input = surfaceInput()
    engine.createSurface(input)
    rig.frame(0)
    startSweep(input, 100)
    runFrames(5, 100)

    cancelSweep(input, 180)

    expect(rig.pending()).toBe(1)

    runFrames(2, 200)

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

  test('wakes only the resized surface', () => {
    const resized = surfaceInput()
    const still = surfaceInput()
    engine.createSurface(resized)
    engine.createSurface(still)
    rig.frame(0)
    const before = contexts.get(still.canvases.base).context.drawImage.mock.calls.length

    rig.resizeTo(resized.canvases.base, 50, 70)
    rig.frame(16)

    expect(resized.canvases.base.width).toBe(50)
    expect(contexts.get(still.canvases.base).context.drawImage).toHaveBeenCalledTimes(before)
  })

  test('ignores the window resizing', () => {
    engine.createSurface(surfaceInput())
    rig.frame(0)

    window.dispatchEvent(new Event('resize'))

    expect(rig.pending()).toBe(0)
  })
})

describe('reduced motion', () => {
  test('draws one still frame then sleeps, even mid-sweep', () => {
    build({}, { reduced: true })
    const input = surfaceInput()
    engine.createSurface(input)
    startSweep(input, 0)

    rig.frame(0)

    expect(drawCount()).toBe(2)
    expect(rig.pending()).toBe(0)
  })

  test('a flip to reduced draws a still frame then sleeps', () => {
    const input = surfaceInput()
    engine.createSurface(input)
    rig.frame(0)
    startSweep(input, 16)
    runFrames(5, 16)
    const before = drawCount()

    rig.flip(true)
    runFrames(3, 200)

    expect(drawCount()).toBe(before + 2)
    expect(rig.pending()).toBe(0)
  })

  test('a flip back wakes the surface', () => {
    build({}, { reduced: true })
    engine.createSurface(surfaceInput())
    rig.frame(0)

    rig.flip(false)

    expect(rig.pending()).toBe(1)
  })

  test('ignores pointer moves', () => {
    build({}, { reduced: true })
    const surface = engine.createSurface(surfaceInput())
    rig.frame(0)

    surface.point(0.2, 0.2)

    expect(rig.pending()).toBe(0)
  })
})

describe('live budget', () => {
  test('draws hovered, then sweeping, before settling surfaces', () => {
    build({ live: 2 })
    const settling = surfaceInput()
    const sweeping = surfaceInput()
    engine.createSurface(sweeping)
    engine.createSurface(settling)
    const hovered = engine.createSurface(surfaceInput())
    startSweep(sweeping, 0)
    hovered.point(0.3, 0.3)

    rig.frame(0)

    const { context } = contexts.get(settling.canvases.base)

    expect(drawCount()).toBe(4)
    expect(context.drawImage).not.toHaveBeenCalled()
  })
})

describe('dispose', () => {
  test('stops listening for the sweep', () => {
    const input = surfaceInput()
    const surface = engine.createSurface(input)
    rig.frame(0)

    surface.dispose()
    startSweep(input, 100)

    expect(rig.pending()).toBe(0)
  })

  test('stops watching the canvas size', () => {
    const surface = engine.createSurface(surfaceInput())

    expect(rig.watching().sizes).toBe(1)

    surface.dispose()

    expect(rig.watching().sizes).toBe(0)
  })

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

describe('theme', () => {
  test('re-reads every surface when the theme changes', () => {
    const onFallback = vi.fn()
    engine.createSurface(surfaceInput('plain', { onFallback }))
    rig.frame(0)
    stubTokens({ '--finish-base': 'transparent' })

    rig.retheme()

    expect(onFallback).toHaveBeenCalledTimes(1)
  })
})

describe('host subscriptions', () => {
  test('watch the theme and motion only while the engine has users', () => {
    const surface = engine.createSurface(surfaceInput())

    expect(rig.watching()).toMatchObject({ motion: 1, themes: 1 })

    surface.dispose()

    expect(rig.watching()).toMatchObject({ motion: 0, themes: 0 })
  })

  test('a motion change wakes every surface', () => {
    engine.createSurface(surfaceInput())
    rig.frame(0)

    rig.flip(true)

    expect(rig.pending()).toBe(1)
  })
})

describe('shader failure', () => {
  test('throws in dev when a program fails to compile', () => {
    vi.stubEnv('DEV', true)
    build({}, { compiles: false })
    engine.createSurface(surfaceInput())

    expect(() => rig.frame(0)).toThrow(/failed to compile/)
    vi.unstubAllEnvs()
  })

  test('falls back quietly in production', () => {
    vi.stubEnv('DEV', false)
    const onFallback = vi.fn()
    build({}, { compiles: false })
    engine.createSurface(surfaceInput('plain', { onFallback }))

    rig.frame(0)

    expect(onFallback).toHaveBeenCalledTimes(1)
    vi.unstubAllEnvs()
  })
})
