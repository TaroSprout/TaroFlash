import { describe, test, expect } from 'vite-plus/test'
import { ref } from 'vue'
import { useReaderPhase } from '@/views/reader/composables/reader-phase'

function withPhase({ loaded = true, laid_out = true, resize = 'idle', moving = false } = {}) {
  const state = {
    loaded: ref(loaded),
    laid_out: ref(laid_out),
    resize: ref(resize),
    moving: ref(moving)
  }
  const phase = useReaderPhase(state)
  return { phase, ...state }
}

describe('useReaderPhase', () => {
  describe('a load', () => {
    test('is loading until the lesson is in and its resume point applied', () => {
      const { phase, loaded } = withPhase({ loaded: false })
      expect(phase.value).toBe('loading')

      loaded.value = true
      expect(phase.value).toBe('ready')
    })

    test('is loading until the reading spread is laid out', () => {
      const { phase, laid_out } = withPhase({ laid_out: false })
      expect(phase.value).toBe('loading')

      laid_out.value = true
      expect(phase.value).toBe('ready')
    })

    test('a re-layout with no resize goes back to loading', () => {
      const { phase, laid_out } = withPhase()

      laid_out.value = false
      expect(phase.value).toBe('loading')
    })
  })

  describe('a resize', () => {
    test('settles from its snapshot through to the new layout being ready', () => {
      const { phase, resize, laid_out } = withPhase()

      resize.value = 'resizing'
      expect(phase.value).toBe('settling')

      laid_out.value = false
      resize.value = 'committed'
      expect(phase.value).toBe('settling')

      laid_out.value = true
      expect(phase.value).toBe('ready')

      resize.value = 'idle'
      expect(phase.value).toBe('ready')
    })

    test('keeps settling while the size is still changing, laid out or not', () => {
      const { phase } = withPhase({ resize: 'resizing', laid_out: true })
      expect(phase.value).toBe('settling')
    })

    test('covers a load: the snapshot shows, not the skeleton', () => {
      const { phase, resize } = withPhase({ loaded: false, resize: 'resizing' })
      expect(phase.value).toBe('settling')

      resize.value = 'idle'
      expect(phase.value).toBe('loading')
    })

    test('a committed size laid out before the lesson is in leaves settling for loading', () => {
      const { phase } = withPhase({ loaded: false, resize: 'committed', laid_out: true })
      expect(phase.value).toBe('loading')
    })
  })

  describe('a turn', () => {
    test('turns while the strip moves and is ready once it rests', () => {
      const { phase, moving } = withPhase()

      moving.value = true
      expect(phase.value).toBe('turning')

      moving.value = false
      expect(phase.value).toBe('ready')
    })

    test('a moving strip does not count while loading or settling', () => {
      const { phase, laid_out, resize } = withPhase({ moving: true, laid_out: false })
      expect(phase.value).toBe('loading')

      laid_out.value = true
      resize.value = 'resizing'
      expect(phase.value).toBe('settling')
    })
  })
})
