import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { createApp, nextTick, ref } from 'vue'
import { usePageAudioSync } from '@/views/reader/composables/reader-sync'

let app = null

beforeEach(() => vi.useFakeTimers())

afterEach(() => {
  app?.unmount()
  app = null
  vi.useRealTimers()
})

// Spreads of ten words, each keyed by its first word; words 0–99 are laid out.
function spreadKeyOf(word) {
  if (word < 0 || word > 99) return undefined
  return Math.floor(word / 10) * 10
}

function withSync({ is_playing = ref(false), active_word = ref(-1), at_rest = ref(true) } = {}) {
  let result
  const seekToWord = vi.fn()
  const locate = vi.fn()

  const host = createApp({
    setup() {
      result = usePageAudioSync({
        is_playing: () => is_playing.value,
        active_word: () => active_word.value,
        at_rest: () => at_rest.value,
        spreadKeyOf,
        locate,
        seekToWord
      })
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  return { ...result, is_playing, active_word, at_rest, seekToWord, locate }
}

async function engage({ is_playing, active_word, at_rest } = {}) {
  const sync = withSync({ is_playing: is_playing ?? ref(false), active_word, at_rest })
  sync.is_playing.value = true
  await nextTick()
  sync.locate.mockClear()
  return sync
}

describe('usePageAudioSync', () => {
  describe('onTurn', () => {
    test('locates the reading position on the turned-to spread and seeks the audio there', () => {
      const { onTurn, locate, seekToWord } = withSync()

      onTurn(20)

      expect(locate).toHaveBeenLastCalledWith(20)
      expect(seekToWord).toHaveBeenCalledWith(20)
    })
  })

  describe('follow before engaging', () => {
    test('locates the reading position on each word without seeking, so a resume moves it', async () => {
      const active_word = ref(-1)
      const { locate, seekToWord } = withSync({ active_word })

      active_word.value = 27
      await nextTick()

      expect(locate).toHaveBeenLastCalledWith(27)
      expect(seekToWord).not.toHaveBeenCalled()
    })

    test('ignores a negative word', () => {
      const { locate } = withSync({ active_word: ref(-1) })

      expect(locate).not.toHaveBeenCalled()
    })
  })

  describe('follow once engaged', () => {
    test('play() latches engaged — a later pause leaves the reading position where the reader is', async () => {
      const sync = await engage({ active_word: ref(5) })

      sync.is_playing.value = false
      await nextTick()

      sync.active_word.value = 32
      await nextTick()

      expect(sync.locate).not.toHaveBeenCalled()
    })

    test('does not move while mid-scroll (not at_rest)', async () => {
      const sync = await engage({ active_word: ref(5), at_rest: ref(false) })

      sync.active_word.value = 45
      await nextTick()

      expect(sync.locate).not.toHaveBeenCalled()
    })

    test('moves the reading position with the playing word when playing and at rest', async () => {
      const sync = await engage({ active_word: ref(5) })

      sync.active_word.value = 45
      await nextTick()

      expect(sync.locate).toHaveBeenLastCalledWith(45)
    })

    test('follows playback past the laid-out pages, so the fold re-anchors there', async () => {
      const sync = await engage({ active_word: ref(5) })

      sync.active_word.value = 250
      await nextTick()

      expect(sync.locate).toHaveBeenLastCalledWith(250)
    })
  })

  describe('settle window after onTurn', () => {
    test('follow ignores a stale active word until the playing word reaches the turned-to spread', async () => {
      const sync = withSync({ is_playing: ref(true), active_word: ref(1) })
      await nextTick()

      sync.onTurn(30)
      sync.locate.mockClear()

      sync.active_word.value = 5
      await nextTick()
      expect(sync.locate).not.toHaveBeenCalled()

      sync.active_word.value = 35
      await nextTick()
      expect(sync.locate).toHaveBeenLastCalledWith(35)
    })

    test('the settle window expires after SETTLE_TIMEOUT_MS, letting follow through again', async () => {
      const sync = withSync({ is_playing: ref(true), active_word: ref(1) })
      await nextTick()

      sync.onTurn(30)
      vi.advanceTimersByTime(1000)

      sync.active_word.value = 55
      await nextTick()

      expect(sync.locate).toHaveBeenLastCalledWith(55)
    })
  })

  describe('unmount', () => {
    test('clears the pending settle timer', () => {
      const { onTurn } = withSync()

      onTurn(20)
      app.unmount()
      app = null

      expect(() => vi.advanceTimersByTime(2000)).not.toThrow()
    })
  })
})
