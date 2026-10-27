import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { createApp, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'

const { collectionQueryMock, setNowPlayingMock, setPositionMock, setAudioModeMock, clearMock } =
  vi.hoisted(() => ({
    collectionQueryMock: vi.fn(),
    setNowPlayingMock: vi.fn(),
    setPositionMock: vi.fn(),
    setAudioModeMock: vi.fn(),
    clearMock: vi.fn()
  }))

vi.mock('@/api/lessons', () => ({ useLessonCollectionQuery: collectionQueryMock }))
vi.mock('@/platform/audio', () => ({
  setNowPlaying: setNowPlayingMock,
  setPosition: setPositionMock,
  setAudioMode: setAudioModeMock,
  clearNowPlaying: clearMock
}))

import { useLessonNowPlaying } from '@/views/reader/composables/now-playing'

function makePlayer() {
  return {
    is_playing: ref(false),
    playback_rate: ref(1),
    duration: ref(120),
    current_time: ref(0),
    seeked: ref(0),
    play: vi.fn(),
    pause: vi.fn(),
    skip: vi.fn(),
    seek: vi.fn()
  }
}

describe('useLessonNowPlaying', () => {
  let app
  let player
  let lesson
  let collection

  function mount() {
    app = createApp({
      setup() {
        useLessonNowPlaying(player, lesson)
        return () => {}
      }
    })
    app.mount(document.createElement('div'))
  }

  function lastHandlers() {
    return setNowPlayingMock.mock.lastCall[0].handlers
  }

  beforeEach(() => {
    player = makePlayer()
    lesson = ref({ id: 1, title: 'Lesson 1', collection_id: 7 })
    collection = ref({ id: 7, title: 'Graded Stories' })
    collectionQueryMock.mockReset()
    collectionQueryMock.mockImplementation(() => ({ data: collection }))
    setNowPlayingMock.mockReset()
    setPositionMock.mockReset()
    setAudioModeMock.mockReset()
    clearMock.mockReset()
  })

  afterEach(() => {
    app?.unmount()
    app = null
  })

  describe('the card', () => {
    test('shows the lesson title over its collection name', () => {
      mount()

      expect(setNowPlayingMock).toHaveBeenCalledTimes(1)
      expect(setNowPlayingMock).toHaveBeenCalledWith({
        title: 'Lesson 1',
        artist: 'Graded Stories',
        artwork: '/app-icon.png',
        handlers: {
          play: expect.any(Function),
          pause: expect.any(Function),
          seekBy: expect.any(Function),
          seekTo: expect.any(Function)
        }
      })
    })

    test('queries the collection by the lesson collection_id, 0 with no lesson', () => {
      lesson.value = undefined
      mount()

      const getter = collectionQueryMock.mock.calls[0][0]
      expect(getter()).toBe(0)
      lesson.value = { id: 2, title: 'Two', collection_id: 9 }
      expect(getter()).toBe(9)
    })

    test('waits for a lesson title before showing the card', async () => {
      lesson.value = undefined
      collection.value = undefined
      mount()

      expect(setNowPlayingMock).not.toHaveBeenCalled()

      lesson.value = { id: 1, title: 'Lesson 1', collection_id: 7 }
      await flushPromises()

      expect(setNowPlayingMock).toHaveBeenCalledTimes(1)
      expect(setNowPlayingMock.mock.lastCall[0]).toMatchObject({ title: 'Lesson 1', artist: '' })
    })

    test('reshows the card with the collection name once it arrives', async () => {
      collection.value = undefined
      mount()

      expect(setNowPlayingMock.mock.lastCall[0]).toMatchObject({ title: 'Lesson 1', artist: '' })

      collection.value = { id: 7, title: 'Graded Stories' }
      await flushPromises()

      expect(setNowPlayingMock).toHaveBeenCalledTimes(2)
      expect(setNowPlayingMock.mock.lastCall[0]).toMatchObject({
        title: 'Lesson 1',
        artist: 'Graded Stories'
      })
    })

    test('accepts the lesson as a getter', () => {
      const source = lesson
      lesson = () => source.value
      mount()

      expect(setNowPlayingMock.mock.lastCall[0]).toMatchObject({ title: 'Lesson 1' })
    })
  })

  describe('handlers', () => {
    test('play and pause drive the player', () => {
      mount()

      lastHandlers().play()
      lastHandlers().pause()

      expect(player.play).toHaveBeenCalledTimes(1)
      expect(player.pause).toHaveBeenCalledTimes(1)
    })

    test('seekBy skips by 10 s in the direction of the delta, whatever its size', () => {
      mount()

      lastHandlers().seekBy(15)
      lastHandlers().seekBy(-3)

      expect(player.skip.mock.calls).toEqual([[10], [-10]])
    })

    test('seekTo seeks the player to the given second', () => {
      mount()

      lastHandlers().seekTo(42.5)

      expect(player.seek).toHaveBeenCalledWith(42.5)
    })
  })

  describe('position', () => {
    test('sends the position once on mount', () => {
      player.current_time.value = 5
      mount()

      expect(setPositionMock).toHaveBeenCalledTimes(1)
      expect(setPositionMock).toHaveBeenCalledWith({ duration: 120, position: 5, rate: 1 })
    })

    test.each([
      ['play', (p) => (p.is_playing.value = true)],
      ['rate', (p) => (p.playback_rate.value = 1.5)],
      ['duration', (p) => (p.duration.value = 300)],
      ['seek', (p) => (p.seeked.value += 1)]
    ])('resends on a %s change with the current state', async (_name, change) => {
      mount()
      player.current_time.value = 33
      change(player)
      await flushPromises()

      expect(setPositionMock).toHaveBeenCalledTimes(2)
      expect(setPositionMock.mock.lastCall[0]).toEqual({
        duration: player.duration.value,
        position: 33,
        rate: player.playback_rate.value
      })
    })

    test('resends on pause', async () => {
      player.is_playing.value = true
      mount()
      player.current_time.value = 12
      player.is_playing.value = false
      await flushPromises()

      expect(setPositionMock).toHaveBeenCalledTimes(2)
      expect(setPositionMock.mock.lastCall[0]).toEqual({ duration: 120, position: 12, rate: 1 })
    })

    test('does not resend on current_time ticks alone', async () => {
      mount()
      player.current_time.value = 1
      await flushPromises()
      player.current_time.value = 2
      await flushPromises()

      expect(setPositionMock).toHaveBeenCalledTimes(1)
    })
  })

  describe('audio mode', () => {
    test('starts ambient when paused', () => {
      mount()

      expect(setAudioModeMock.mock.calls).toEqual([['ambient']])
    })

    test('starts playback when already playing', () => {
      player.is_playing.value = true
      mount()

      expect(setAudioModeMock.mock.calls).toEqual([['playback']])
    })

    test('follows playing', async () => {
      mount()
      player.is_playing.value = true
      await flushPromises()
      player.is_playing.value = false
      await flushPromises()

      expect(setAudioModeMock.mock.calls).toEqual([['ambient'], ['playback'], ['ambient']])
    })
  })

  describe('dispose', () => {
    test('clears the card and returns to ambient on unmount', () => {
      player.is_playing.value = true
      mount()
      expect(clearMock).not.toHaveBeenCalled()

      app.unmount()
      app = null

      expect(clearMock).toHaveBeenCalledTimes(1)
      expect(setAudioModeMock.mock.lastCall).toEqual(['ambient'])
    })
  })
})
