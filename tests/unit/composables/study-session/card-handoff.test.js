import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useCardHandoff } from '@/views/study-session/composables/card-handoff'
import { withSetup } from '@tests/helpers/mount-composable'

const { mockEmitSfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitStudySfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

function useHandoff({ next_card = ref(undefined), active_card = ref(undefined) } = {}) {
  return withSetup(() => useCardHandoff({ next_card, active_card }))
}

describe('useCardHandoff', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
  })

  describe('awaitFlip', () => {
    test('emits nav.page-forward sfx', () => {
      const { result } = useHandoff()

      result.awaitFlip('front')

      expect(mockEmitSfx).toHaveBeenCalledWith('nav.page-forward')
    })

    test('sets next_card_side to the requested side', () => {
      const { result } = useHandoff()

      result.awaitFlip('back')

      expect(result.next_card_side.value).toBe('back')
    })

    test('resolves when onNextCardFlipped is called', async () => {
      const { result } = useHandoff()
      let resolved = false
      result.awaitFlip('front').then(() => (resolved = true))
      await flushPromises()

      expect(resolved).toBe(false)

      result.onNextCardFlipped()
      await flushPromises()

      expect(resolved).toBe(true)
    })

    test('resets next_card_side to cover after resolving', async () => {
      const { result } = useHandoff()
      result.awaitFlip('front')

      result.onNextCardFlipped()
      await flushPromises()

      expect(result.next_card_side.value).toBe('cover')
    })

    test('unmounting resolves a pending flip', async () => {
      const { result, app } = useHandoff()
      let resolved = false
      result.awaitFlip('front').then(() => (resolved = true))

      app.unmount()
      await flushPromises()

      expect(resolved).toBe(true)
    })
  })

  describe('preview_card', () => {
    test('is the next card outside a handoff', () => {
      const { result } = useHandoff({ next_card: ref({ id: 2 }), active_card: ref({ id: 1 }) })

      expect(result.preview_card.value).toEqual({ id: 2 })
    })

    test('follows the active card during a handoff', () => {
      const next_card = ref({ id: 2 })
      const active_card = ref({ id: 1 })
      const { result } = useHandoff({ next_card, active_card })

      active_card.value = { id: 2 }
      next_card.value = { id: 3 }
      result.startHandoff()

      expect(result.handoff.value).toBe(true)
      expect(result.preview_card.value).toEqual({ id: 2 })
    })

    test('returns to the next card once the incoming card flips', async () => {
      const { result } = useHandoff({ next_card: ref({ id: 3 }), active_card: ref({ id: 2 }) })
      result.startHandoff()
      result.awaitFlip('front')

      result.onNextCardFlipped()
      await nextTick()

      expect(result.handoff.value).toBe(false)
      expect(result.preview_card.value).toEqual({ id: 3 })
    })

    test('endHandoff returns it to the next card', () => {
      const { result } = useHandoff({ next_card: ref({ id: 3 }), active_card: ref({ id: 2 }) })
      result.startHandoff()

      result.endHandoff()

      expect(result.preview_card.value).toEqual({ id: 3 })
    })
  })

  describe('settling a stuck flip', () => {
    test('settles a pending flip and ends the handoff when the incoming card is replaced', async () => {
      const next_card = ref({ id: 3 })
      const active_card = ref({ id: 2 })
      const { result } = useHandoff({ next_card, active_card })
      result.startHandoff()
      let resolved = false
      result.awaitFlip('front').then(() => (resolved = true))
      await nextTick()

      active_card.value = { id: 3 }
      next_card.value = { id: 4 }
      await flushPromises()

      expect(resolved).toBe(true)
      expect(result.handoff.value).toBe(false)
      expect(result.next_card_side.value).toBe('cover')
    })

    test('settleFlip resolves a pending flip and ends the handoff', async () => {
      const { result } = useHandoff({ next_card: ref({ id: 3 }), active_card: ref({ id: 2 }) })
      result.startHandoff()
      let resolved = false
      result.awaitFlip('front').then(() => (resolved = true))

      result.settleFlip()
      await flushPromises()

      expect(resolved).toBe(true)
      expect(result.handoff.value).toBe(false)
    })

    test('settleFlip keeps a handoff that has no flip pending', () => {
      const { result } = useHandoff({ next_card: ref({ id: 3 }), active_card: ref({ id: 2 }) })
      result.startHandoff()

      result.settleFlip()

      expect(result.handoff.value).toBe(true)
    })
  })
})
