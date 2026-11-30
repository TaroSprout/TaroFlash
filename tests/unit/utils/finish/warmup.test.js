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

  test('deletes the shaders of a program still compiling when the context tears down', () => {
    engine.hold(['plain'])
    gl().getExtension.mockReturnValue({ COMPLETION_STATUS_KHR: 0x91b1, loseContext: vi.fn() })
    gl().getProgramParameter.mockImplementation((_, name) => name !== 0x91b1)
    runFrames(1)
    const created = gl().createShader.mock.results.map((result) => result.value)

    engine.destroy()

    const deleted = gl().deleteShader.mock.calls.map(([shader]) => shader)
    expect(created).toHaveLength(2)
    expect(deleted).toEqual(expect.arrayContaining(created))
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

describe('overlapping holds', () => {
  test('a second hold does not cancel the first', () => {
    engine.hold(['foil'])
    rig.frame(0)
    engine.hold(['holo'])

    runFrames(20)

    expect(linkCount()).toBe(7)
    expect(rig.pending()).toBe(0)
  })

  test('releasing one hold keeps warming the other', () => {
    engine.hold(['foil'])
    const release = engine.hold(['holo'])

    release()
    runFrames(20)

    expect(linkCount()).toBe(3)
  })

  test('a finish stays queued while another hold still names it', () => {
    const release = engine.hold(['foil'])
    engine.hold(['foil'])

    release()
    runFrames(20)

    expect(linkCount()).toBe(3)
  })

  test('a context lost mid-warm re-prepares every held finish once restored', () => {
    engine.hold(['holo'])
    rig.frame(0)

    rig.canvases[0].fire('webglcontextlost')
    runFrames(5)

    expect(linkCount()).toBe(1)
    expect(rig.pending()).toBe(0)

    rig.canvases[0].fire('webglcontextrestored')
    runFrames(20)

    expect(linkCount()).toBe(5)
    expect(rig.pending()).toBe(0)
  })

  test('the context idles only once every hold and surface is gone', () => {
    const first = engine.hold(['plain'])
    const second = engine.hold(['foil'])
    const surface = engine.createSurface(surfaceInput('plain'))

    first()
    surface.dispose()
    vi.advanceTimersByTime(20_000)

    expect(gl().loseContext).not.toHaveBeenCalled()

    const again = engine.createSurface(surfaceInput('plain'))
    second()
    vi.advanceTimersByTime(20_000)

    expect(gl().loseContext).not.toHaveBeenCalled()

    again.dispose()
    vi.advanceTimersByTime(10_000)

    expect(gl().loseContext).toHaveBeenCalledTimes(1)
  })

  test('releases the finishes it was given, even if the caller mutates its array', () => {
    const finishes = ['foil']
    const release = engine.hold(finishes)
    finishes[0] = 'holo'

    release()
    runFrames(10)

    expect(linkCount()).toBe(0)
  })

  test('a release after destroy leaves a later hold counted', () => {
    const stale = engine.hold(['plain'])
    engine.destroy()
    stale()

    engine.hold(['plain'])
    engine.createSurface(surfaceInput('plain')).dispose()
    vi.advanceTimersByTime(20_000)

    expect(rig.canvases.at(-1).gl.loseContext).not.toHaveBeenCalled()
  })
})
