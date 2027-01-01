import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { playCandle } from '@/game/music/crackle-player'

const SECONDS = 60
const TICK_MS = 200

class FakeNode {
  constructor(context, options) {
    Object.assign(this, { context, options, start: vi.fn(), disconnect: vi.fn() })
    context.nodes.push(this)
  }

  connect(to) {
    this.to = to

    return to
  }
}

class FakeBuffer {
  copyToChannel() {}
}

function lightCandle() {
  const context = { currentTime: 0, destination: {}, nodes: [] }
  const candle = playCandle(context)
  const [output] = context.nodes

  function burnFor(seconds) {
    for (let ms = 0; ms < seconds * 1000; ms += TICK_MS) {
      vi.advanceTimersByTime(TICK_MS)
      context.currentTime += TICK_MS / 1000
    }
  }

  function sparks() {
    return context.nodes.filter((node) => node.start.mock.calls.length > 0)
  }

  return { candle, context, output, burnFor, sparks }
}

function endOf(node) {
  return node.to instanceof FakeNode ? endOf(node.to) : node
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('AudioBuffer', FakeBuffer)
  for (const name of ['GainNode', 'AudioBufferSourceNode', 'StereoPannerNode']) {
    vi.stubGlobal(name, class extends FakeNode {})
  }
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('playCandle', () => {
  test('plays straight to the speakers at level 55', () => {
    const { output, context } = lightCandle()

    expect(output.to).toBe(context.destination)
    expect(output.options.gain).toBeCloseTo(0.494, 3)
  })

  test('keeps throwing sparks into its output', () => {
    const { output, burnFor, sparks } = lightCandle()
    burnFor(SECONDS)
    const first_minute = sparks().length
    burnFor(SECONDS)

    expect(first_minute).toBeGreaterThan(0)
    expect(sparks().length).toBeGreaterThan(first_minute)
    expect(sparks().every((spark) => endOf(spark) === output)).toBe(true)
  })

  test('throws no more sparks once stopped, and lets go of the speakers', () => {
    const { candle, output, burnFor, sparks } = lightCandle()
    burnFor(SECONDS)
    candle.stop()
    const before = sparks().length
    burnFor(SECONDS)

    expect(sparks().length).toBe(before)
    expect(output.disconnect).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
})
