import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createFinishEngine } from '@/utils/finish'
import { fakeHost, stubCanvasContexts, stubTokens, surfaceInput } from './fakes'

let engine
let rig

beforeEach(() => {
  vi.useFakeTimers()
  stubCanvasContexts()
  stubTokens()
  rig = fakeHost()
  engine = createFinishEngine({ host: rig.host, live: 4, resident: 24 })
})

afterEach(() => {
  engine.destroy()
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

describe('hold', () => {
  test('compiles one program per frame until every pass of each finish is ready', () => {
    engine.hold(['foil', 'plain', 'foil'])

    rig.frame(0)
    expect(linkCount()).toBe(1)

    runFrames(10)

    expect(linkCount()).toBe(5)
    expect(rig.pending()).toBe(0)
  })

  test('a surface created after the warm-up links no new programs', () => {
    engine.hold(['holo'])
    runFrames(10)
    const warmed = linkCount()

    engine.createSurface(surfaceInput('holo'))
    rig.frame(200)

    expect(linkCount()).toBe(warmed)
    expect(gl().drawArrays).toHaveBeenCalledTimes(4)
  })

  test('waits on a program the driver is still compiling in parallel', () => {
    let complete = false
    engine.hold(['plain'])
    gl().getExtension.mockReturnValue({ COMPLETION_STATUS_KHR: 0x91b1, loseContext: vi.fn() })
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
    const release = engine.hold(['plain'])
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
    engine.destroy()
    engine = createFinishEngine({ host: rig.host, live: 4, resident: 0 })

    const release = engine.hold(['holo'])
    release()

    expect(rig.pending()).toBe(0)
    expect(rig.canvases).toHaveLength(0)
  })
})
