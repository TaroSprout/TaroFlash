import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { withSetup } from '@tests/helpers/mount-composable'
import { usePlaceMusic } from '@/game/music/use-place-music'

const { perform, sound } = vi.hoisted(() => ({
  perform: vi.fn((scene, context) => ({ context, stop: vi.fn() })),
  sound: { context: undefined, unlock: undefined }
}))

vi.mock('@/game/music/performance', () => ({ perform }))
vi.mock('@/sfx/engine', () => ({
  default: {
    context: () => sound.context,
    onUnlock: (cb) => {
      sound.unlock = cb
      return () => (sound.unlock = undefined)
    }
  }
}))

function unlockWith(context) {
  sound.context = context
  sound.unlock?.()
}

beforeEach(() => {
  perform.mockClear()
  sound.unlock = undefined
})

describe('usePlaceMusic', () => {
  test.each(['table', 'box'])('plays the table music at the %s, from the first tap', (at) => {
    withSetup(() => usePlaceMusic({ at }))
    expect(perform).not.toHaveBeenCalled()

    const context = {}
    unlockWith(context)

    expect(perform).toHaveBeenCalledExactlyOnceWith('table', context)
  })

  test('stays silent in a session', () => {
    withSetup(() => usePlaceMusic({ at: 'session' }))

    unlockWith({})

    expect(perform).not.toHaveBeenCalled()
  })

  test('starts over only when the audio connection was rebuilt', () => {
    withSetup(() => usePlaceMusic({ at: 'table' }))
    const context = {}
    unlockWith(context)

    unlockWith(context)
    expect(perform).toHaveBeenCalledTimes(1)

    unlockWith({})
    expect(perform).toHaveBeenCalledTimes(2)
    expect(perform.mock.results[0].value.stop).toHaveBeenCalled()
  })

  test('fades out when the place is left', () => {
    const { unmount } = withSetup(() => usePlaceMusic({ at: 'table' }))
    unlockWith({})

    unmount()

    expect(perform.mock.results[0].value.stop).toHaveBeenCalled()
  })
})
