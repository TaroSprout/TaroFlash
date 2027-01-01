import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { withSetup } from '@tests/helpers/mount-composable'
import { useCrackle } from '@/game/music/use-crackle'

const { playCandle, sound } = vi.hoisted(() => ({
  playCandle: vi.fn((context) => ({ context, stop: vi.fn() })),
  sound: { context: undefined, unlock: undefined }
}))

vi.mock('@/game/music/crackle-player', () => ({ playCandle }))
vi.mock('@/sfx/engine', () => ({
  default: {
    context: () => sound.context,
    onUnlock: (cb) => {
      sound.unlock = cb
      if (sound.context) cb()
      return () => (sound.unlock = undefined)
    }
  }
}))

function unlockWith(context) {
  sound.context = context
  sound.unlock?.()
}

function crackleAt(at) {
  const { result, unmount } = withSetup(useCrackle)
  result.moveTo({ at })

  return { ...result, unmount }
}

function stopOf(index) {
  return playCandle.mock.results[index].value.stop
}

beforeEach(() => {
  playCandle.mockClear()
  sound.context = undefined
  sound.unlock = undefined
})

describe('useCrackle', () => {
  test.each(['table', 'box', 'session'])('crackles at the %s, from the first tap', (at) => {
    crackleAt(at)
    expect(playCandle).not.toHaveBeenCalled()

    const context = {}
    unlockWith(context)

    expect(playCandle).toHaveBeenCalledExactlyOnceWith(context)
  })

  test('carries on unbroken between the table, a box and a session', () => {
    const { moveTo } = crackleAt('table')
    unlockWith({})

    for (const at of ['box', 'session', 'table', 'session', 'box']) moveTo({ at })

    expect(playCandle).toHaveBeenCalledTimes(1)
    expect(stopOf(0)).not.toHaveBeenCalled()
  })

  test.each(['table', 'session'])('starts over at the %s on a rebuilt connection', (at) => {
    crackleAt(at)
    unlockWith({})

    const rebuilt = {}
    unlockWith(rebuilt)

    expect(stopOf(0)).toHaveBeenCalledTimes(1)
    expect(playCandle).toHaveBeenCalledTimes(2)
    expect(playCandle.mock.lastCall[0]).toBe(rebuilt)
  })

  test('is silent on the start page, and crackles only once it is left', () => {
    const { moveTo } = crackleAt('start')
    unlockWith({})
    expect(playCandle).not.toHaveBeenCalled()

    moveTo({ at: 'table' })
    expect(playCandle).toHaveBeenCalledTimes(1)

    moveTo({ at: 'start' })
    expect(stopOf(0)).toHaveBeenCalledTimes(1)

    unlockWith({})
    expect(playCandle).toHaveBeenCalledTimes(1)
  })

  test('stops with the game', () => {
    const { unmount } = crackleAt('session')
    unlockWith({})

    unmount()

    expect(stopOf(0)).toHaveBeenCalledTimes(1)
  })
})
