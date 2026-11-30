import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { SWEEP_REST } from '@/utils/finish/timing'
import { stubCanvasContexts, stubTokens, surfaceInput } from './fakes'

let surface

beforeEach(async () => {
  vi.resetModules()
  stubCanvasContexts()
  stubTokens()
  surface = await import('@/utils/finish/surface')
})

afterEach(() => {
  vi.restoreAllMocks()
})

function measuredRecord(finish = 'plain') {
  const record = surface.createRecord(surfaceInput(finish), false)
  surface.resize(record, { width: 100, height: 140 }, 3)
  return record
}

describe('createRecord', () => {
  test('builds one target per pass, base first', () => {
    const record = surface.createRecord(surfaceInput('holo'), false)

    expect(record.targets.map((target) => target.pass)).toEqual([
      'base',
      'soft-light',
      'color',
      'screen'
    ])
  })

  test('refuses a surface whose tokens do not parse', () => {
    stubTokens({ '--finish-base': 'transparent' })

    expect(surface.createRecord(surfaceInput('plain'), false)).toBeNull()
  })

  test('refuses a surface missing a light canvas', () => {
    const input = surfaceInput('foil')
    input.canvases.lights = input.canvases.lights.slice(0, 1)

    expect(surface.createRecord(input, false)).toBeNull()
  })
})

describe('resize', () => {
  test('scales the css size by a device pixel ratio capped at 2', () => {
    const record = measuredRecord()

    expect(record.size).toEqual({ width: 200, height: 280, dpr: 2 })
  })

  test('rounds the scaled size to whole pixels', () => {
    const record = surface.createRecord(surfaceInput(), false)

    surface.resize(record, { width: 100.4, height: 50.6 }, 1.5)

    expect(record.size).toEqual({ width: 151, height: 76, dpr: 1.5 })
  })
})

describe('light easing', () => {
  test('eases toward an engaged pointer and stays busy until it settles', () => {
    const record = measuredRecord()
    record.pointer = { x: 1, y: 0, engaged: true }

    const frame = surface.stepFrame(record, 16, 1 / 60, false)

    expect(frame.pointer[0]).toBeGreaterThan(0.5)
    expect(frame.pointer[0]).toBeLessThan(1)
    expect(surface.isBusy(record, 16, false)).toBe(true)
  })

  test('snaps to the target once drift falls under the settle threshold', () => {
    const record = measuredRecord()
    record.pointer = { x: 0.5005, y: 0.5, engaged: false }

    expect(surface.isBusy(record, 0, false)).toBe(false)
    expect(record.eased.x).toBe(0.5005)
  })
})

describe('sweep clock', () => {
  test('starts at the given start time', () => {
    const record = measuredRecord()

    surface.startSweep(record, 5000)
    surface.stepFrame(record, 5100, 1 / 60, false)

    expect(record.sweep.started).toBe(5000)
    expect(surface.isSweeping(record, 5000 + 1000)).toBe(true)
    expect(surface.isSweeping(record, 5000 + 2000)).toBe(false)
  })

  test('cancel rests', () => {
    const record = measuredRecord()
    surface.startSweep(record, 0)

    surface.cancelSweep(record)

    expect(surface.isSweeping(record, 100)).toBe(false)
    expect(surface.stepFrame(record, 100, 1 / 60, false).sweep).toBe(SWEEP_REST)
  })

  test('rests off-card while no sweep is on', () => {
    const record = measuredRecord()

    expect(surface.stepFrame(record, 0, 0, false).sweep).toBe(SWEEP_REST)
  })
})

describe('reduced motion', () => {
  test('draws a still rest frame and never stays busy', () => {
    const record = measuredRecord()
    record.pointer = { x: 1, y: 1, engaged: true }
    surface.startSweep(record, 0)

    const frame = surface.stepFrame(record, 0, 1 / 60, true)

    expect(frame).toMatchObject({ pointer: [0.5, 0.5], active: 0, sweep: SWEEP_REST })
    expect(surface.isBusy(record, 0, true)).toBe(false)
  })
})

describe('rank', () => {
  test('orders hovered before sweeping before settling', () => {
    const hovered = measuredRecord()
    const sweeping = measuredRecord()
    const settling = measuredRecord()
    hovered.pointer.engaged = true
    surface.startSweep(sweeping, 0)

    expect([hovered, sweeping, settling].map((record) => surface.rank(record, 0))).toEqual([
      0, 1, 2
    ])
  })
})

describe('releaseCanvases', () => {
  test('zeroes every canvas so the memory frees at once', () => {
    const record = measuredRecord('foil')

    surface.releaseCanvases(record)

    record.targets.forEach((target) => expect(target.canvas.width).toBe(0))
  })
})
