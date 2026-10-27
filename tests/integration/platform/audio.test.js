import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'

const { registerPluginMock, setCategoryMock, runtime } = vi.hoisted(() => ({
  registerPluginMock: vi.fn(),
  setCategoryMock: vi.fn(),
  runtime: { native: false }
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => runtime.native },
  registerPlugin: registerPluginMock
}))

let loads = 0

async function loadAudio(target) {
  runtime.native = target === 'app'
  return import(/* @vite-ignore */ `/src/platform/audio.ts?case=${++loads}`)
}

function stubNavigator(name, value) {
  Object.defineProperty(navigator, name, { value, configurable: true, writable: true })
}

function makeMediaSession() {
  return { metadata: null, setActionHandler: vi.fn(), setPositionState: vi.fn() }
}

function makeHandlers() {
  return { play: vi.fn(), pause: vi.fn(), seekBy: vi.fn(), seekTo: vi.fn() }
}

const NOW_PLAYING = {
  title: 'Lesson 1',
  artist: 'Graded Stories',
  artwork: '/app-icon.png'
}

describe('platform/audio', () => {
  let session

  beforeEach(() => {
    session = makeMediaSession()
    stubNavigator('mediaSession', session)
    registerPluginMock.mockReset()
    registerPluginMock.mockReturnValue({ setCategory: setCategoryMock })
    setCategoryMock.mockReset()
    setCategoryMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    delete navigator.mediaSession
    delete navigator.audioSession
    runtime.native = false
  })

  describe('setAudioMode on the web', () => {
    test('leaves navigator.audioSession alone', async () => {
      const audio_session = { type: 'auto' }
      stubNavigator('audioSession', audio_session)
      const { setAudioMode } = await loadAudio('web')

      setAudioMode('playback')

      expect(audio_session.type).toBe('auto')
    })

    test('does not throw without navigator.audioSession', async () => {
      const { setAudioMode } = await loadAudio('web')

      expect(() => setAudioMode('playback')).not.toThrow()
    })
  })

  describe('setAudioMode in the app', () => {
    test('registers the AudioSession plugin', async () => {
      await loadAudio('app')

      expect(registerPluginMock).toHaveBeenCalledWith('AudioSession')
    })

    test.each([['playback'], ['ambient']])(
      'sets WebKit audioSession.type to %s when present, skipping the plugin',
      async (mode) => {
        const audio_session = { type: 'auto' }
        stubNavigator('audioSession', audio_session)
        const { setAudioMode } = await loadAudio('app')

        setAudioMode(mode)

        expect(audio_session.type).toBe(mode)
        expect(setCategoryMock).not.toHaveBeenCalled()
      }
    )

    test.each([['playback'], ['ambient']])(
      'falls back to the plugin setCategory with %s without audioSession',
      async (mode) => {
        stubNavigator('audioSession', undefined)
        const { setAudioMode } = await loadAudio('app')

        setAudioMode(mode)

        expect(setCategoryMock).toHaveBeenCalledWith({ mode })
      }
    )

    test('swallows a rejected setCategory', async () => {
      const failures = []
      const onRejection = (event) => failures.push(event.reason)
      window.addEventListener('unhandledrejection', onRejection)
      setCategoryMock.mockRejectedValue(new Error('no session'))
      const { setAudioMode } = await loadAudio('app')

      expect(() => setAudioMode('playback')).not.toThrow()
      await flushPromises()
      await new Promise((resolve) => setTimeout(resolve, 0))
      window.removeEventListener('unhandledrejection', onRejection)

      expect(setCategoryMock).toHaveBeenCalledTimes(1)
      expect(failures).toEqual([])
    })
  })

  describe.each([['web'], ['app']])('now playing (%s)', (runtime) => {
    function handlerFor(action) {
      return session.setActionHandler.mock.calls.filter(([a]) => a === action).at(-1)[1]
    }

    test('sets the metadata with the 1024x1024 artwork', async () => {
      const { setNowPlaying } = await loadAudio(runtime)

      setNowPlaying({ ...NOW_PLAYING, handlers: makeHandlers() })

      expect(session.metadata).toBeInstanceOf(MediaMetadata)
      expect(session.metadata.title).toBe('Lesson 1')
      expect(session.metadata.artist).toBe('Graded Stories')
      expect(session.metadata.artwork).toHaveLength(1)
      expect(session.metadata.artwork[0]).toMatchObject({ sizes: '1024x1024', type: 'image/png' })
      expect(session.metadata.artwork[0].src).toBe(new URL('/app-icon.png', location.href).href)
    })

    test('wires play, pause, seek handlers and clears the track actions', async () => {
      const { setNowPlaying } = await loadAudio(runtime)

      setNowPlaying({ ...NOW_PLAYING, handlers: makeHandlers() })

      const set = Object.fromEntries(session.setActionHandler.mock.calls)
      expect(Object.keys(set).sort()).toEqual(
        [
          'nexttrack',
          'pause',
          'play',
          'previoustrack',
          'seekbackward',
          'seekforward',
          'seekto'
        ].sort()
      )
      for (const action of ['play', 'pause', 'seekbackward', 'seekforward', 'seekto']) {
        expect(set[action]).toBeInstanceOf(Function)
      }
      expect(set.previoustrack).toBeNull()
      expect(set.nexttrack).toBeNull()
    })

    test('the handlers drive the given callbacks', async () => {
      const handlers = makeHandlers()
      const { setNowPlaying } = await loadAudio(runtime)
      setNowPlaying({ ...NOW_PLAYING, handlers })

      handlerFor('play')({ action: 'play' })
      handlerFor('pause')({ action: 'pause' })
      handlerFor('seekbackward')({ action: 'seekbackward' })
      handlerFor('seekbackward')({ action: 'seekbackward', seekOffset: 5 })
      handlerFor('seekforward')({ action: 'seekforward' })
      handlerFor('seekforward')({ action: 'seekforward', seekOffset: 15 })
      handlerFor('seekto')({ action: 'seekto', seekTime: 42 })
      handlerFor('seekto')({ action: 'seekto' })

      expect(handlers.play).toHaveBeenCalledTimes(1)
      expect(handlers.pause).toHaveBeenCalledTimes(1)
      expect(handlers.seekBy.mock.calls).toEqual([[-10], [-5], [10], [15]])
      expect(handlers.seekTo.mock.calls).toEqual([[42]])
    })

    test('an action the browser rejects is skipped and the rest still set', async () => {
      session.setActionHandler.mockImplementation((action) => {
        if (action === 'seekto') throw new TypeError('unsupported')
      })
      const { setNowPlaying } = await loadAudio(runtime)

      expect(() => setNowPlaying({ ...NOW_PLAYING, handlers: makeHandlers() })).not.toThrow()
      expect(session.setActionHandler.mock.calls.map(([a]) => a)).toContain('nexttrack')
    })

    test('setNowPlaying, setPosition and clearNowPlaying do nothing without mediaSession', async () => {
      stubNavigator('mediaSession', undefined)
      const { setNowPlaying, setPosition, clearNowPlaying } = await loadAudio(runtime)

      expect(() => setNowPlaying({ ...NOW_PLAYING, handlers: makeHandlers() })).not.toThrow()
      expect(() => setPosition({ duration: 10, position: 1, rate: 1 })).not.toThrow()
      expect(() => clearNowPlaying()).not.toThrow()
    })

    test('setPosition sends the position state', async () => {
      const { setPosition } = await loadAudio(runtime)

      setPosition({ duration: 120, position: 30, rate: 1.5 })

      expect(session.setPositionState).toHaveBeenCalledWith({
        duration: 120,
        playbackRate: 1.5,
        position: 30
      })
    })

    test.each([
      [-5, 0],
      [500, 120]
    ])('setPosition clamps position %s to %s', async (position, clamped) => {
      const { setPosition } = await loadAudio(runtime)

      setPosition({ duration: 120, position, rate: 1 })

      expect(session.setPositionState).toHaveBeenCalledWith({
        duration: 120,
        playbackRate: 1,
        position: clamped
      })
    })

    test.each([[0], [-1], [NaN], [Infinity]])(
      'setPosition skips a duration of %s',
      async (duration) => {
        const { setPosition } = await loadAudio(runtime)

        setPosition({ duration, position: 0, rate: 1 })

        expect(session.setPositionState).not.toHaveBeenCalled()
      }
    )

    test('setPosition swallows a rejected position state', async () => {
      session.setPositionState.mockImplementation(() => {
        throw new TypeError('bad state')
      })
      const { setPosition } = await loadAudio(runtime)

      expect(() => setPosition({ duration: 120, position: 1, rate: 1 })).not.toThrow()
      expect(session.setPositionState).toHaveBeenCalledTimes(1)
    })

    test('clearNowPlaying drops the metadata and every handler', async () => {
      const { setNowPlaying, clearNowPlaying } = await loadAudio(runtime)
      setNowPlaying({ ...NOW_PLAYING, handlers: makeHandlers() })
      session.setActionHandler.mockClear()

      clearNowPlaying()

      expect(session.metadata).toBeNull()
      expect(session.setActionHandler.mock.calls).toEqual([
        ['play', null],
        ['pause', null],
        ['seekbackward', null],
        ['seekforward', null],
        ['seekto', null],
        ['previoustrack', null],
        ['nexttrack', null]
      ])
    })
  })
})
