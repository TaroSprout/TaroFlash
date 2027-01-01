import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { playPiano, preparePiano } from '@/game/music/instruments/piano'

const { asked, playClip } = vi.hoisted(() => ({ asked: [], playClip: vi.fn() }))

vi.mock('@/game/music/instruments/piano-worker.ts?worker', () => ({
  default: class {
    terminate() {}

    postMessage(tones) {
      asked.push(tones)
      for (const tone of tones) {
        queueMicrotask(() => this.onmessage({ data: { ...tone, samples: { ...tone } } }))
      }
    }
  }
}))
vi.mock('@/game/music/instruments/clip', () => ({
  clipOf: (samples) => ({ samples }),
  playClip
}))

beforeEach(() => {
  asked.length = 0
  playClip.mockClear()
})

describe('the piano', () => {
  test('prepares one key at two rings as two clips', async () => {
    const short = { key: 60, ring: 1 }
    const long = { key: 60, ring: 2.2 }
    await preparePiano([short, long, short])

    playPiano(short, {})
    playPiano(long, {})

    expect(asked).toEqual([[short, long]])
    expect(playClip.mock.calls.map(([clip]) => clip)).toEqual([
      { samples: short },
      { samples: long }
    ])
  })

  test('asks only for the tones it has not prepared yet', async () => {
    const kept = { key: 62, ring: 1 }
    const added = { key: 64, ring: 1 }
    await preparePiano([kept])
    await preparePiano([kept, added])
    await preparePiano([kept, added])

    expect(asked).toEqual([[kept], [added]])
  })
})
