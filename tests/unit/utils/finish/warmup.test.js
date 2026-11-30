import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { fakeHost, stubCanvasContexts, stubTokens, surfaceInput } from './fakes'

let engine
let rig

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  stubCanvasContexts()
  stubTokens()
  engine = await import('@/utils/finish')
  rig = fakeHost()
  engine.configureFinishEngine({ host: rig.host, live: 4, resident: 24, reduced_motion: false })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function gl() {
  return rig.canvases[0].gl
}

function linkCount() {
  return gl().linkProgram.mock.calls.length
}

function runFrames(count) {
  for (let i = 0; i < count; i++) rig.frame(i * 16)
}

describe('holdFinishEngine', () => {
  test('compiles one program per frame until every pass of each finish is ready', () => {
    engine.holdFinishEngine(['foil', 'plain', 'foil'])

    rig.frame(0)
    expect(linkCount()).toBe(1)

    runFrames(10)

    expect(linkCount()).toBe(5)
    expect(rig.pending()).toBe(0)
  })

  test('a surface created after the warm-up links no new programs', () => {
    engine.holdFinishEngine(['holo'])
    runFrames(10)
    const warmed = linkCount()

    engine.createSurface(surfaceInput('holo'))
    rig.frame(200)

    expect(linkCount()).toBe(warmed)
    expect(gl().drawArrays).toHaveBeenCalledTimes(4)
  })

  test('waits on a program the driver is still compiling in parallel', () => {
    let complete = false
    engine.holdFinishEngine(['plain'])
    gl().getExtension.mockReturnValue({ COMPLETION_STATUS_KHR: 0x91b1 })
    gl().getProgramParameter.mockImplementation((_, name) => name !== 0x91b1 || complete)

    runFrames(3)

    expect(linkCount()).toBe(1)
    expect(rig.pending()).toBe(1)

    complete = true
    runFrames(3)

    expect(linkCount()).toBe(2)
    expect(rig.pending()).toBe(0)
  })

  test('keeps the context alive past the last surface until released', () => {
    const release = engine.holdFinishEngine(['plain'])
    runFrames(5)
    const surface = engine.createSurface(surfaceInput('plain'))

    surface.dispose()
    vi.advanceTimersByTime(20_000)

    expect(gl().loseContext).not.toHaveBeenCalled()

    release()
    release()
    vi.advanceTimersByTime(10_000)

    expect(gl().loseContext).toHaveBeenCalledTimes(1)
  })

  test('does nothing when the budget allows no surfaces', () => {
    engine.configureFinishEngine({ resident: 0 })

    const release = engine.holdFinishEngine(['holo'])
    release()

    expect(rig.pending()).toBe(0)
    expect(rig.canvases).toHaveLength(0)
  })
})
