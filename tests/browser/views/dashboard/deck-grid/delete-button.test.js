import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockAlertWarn, mockNoticeError, mockDeleteDeck } = vi.hoisted(() => ({
  mockAlertWarn: vi.fn(),
  mockNoticeError: vi.fn(),
  mockDeleteDeck: vi.fn()
}))

vi.mock('@/composables/alert', () => ({
  useAlert: () => ({ warn: mockAlertWarn })
}))

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: mockNoticeError, success: vi.fn() })
}))

vi.mock('@/composables/data', () => ({
  useDeckWrites: () => ({ deleteDeck: mockDeleteDeck })
}))

vi.mock('@/platform/media-query', () => ({
  // fine pointer — staged-tap fires the press action immediately, no
  // animation timing to advance in the test
  useMatchMedia: () => ref(false),
  useMediaQuery: () => ref(false)
}))

vi.mock('gsap', () => {
  const m = createGsapTimelineMock()
  return {
    gsap: {
      timeline: m.timeline,
      to: m.to,
      isTweening: m.isTweening,
      set: m.set,
      context: m.context,
      globalTimeline: m.globalTimeline
    }
  }
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Component import (after mocks) ────────────────────────────────────────────

import { createGsapTimelineMock, motionStoreStub } from '@tests/fixtures/motion'

import { DeckGridDeleteButton } from '@tests/support/views/dashboard/sections/deck-grid/delete-button/delete-button.js'

// ── Helpers ───────────────────────────────────────────────────────────────────

const DECK = { id: 7, title: 'Deck 7' }

function mountButton() {
  return DeckGridDeleteButton.mount({
    props: { deck: DECK }
  })
}

function confirmResponse(value) {
  mockAlertWarn.mockReturnValueOnce({ response: Promise.resolve(value) })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockAlertWarn.mockReset()
  mockNoticeError.mockReset()
  mockDeleteDeck.mockReset()
  mockDeleteDeck.mockResolvedValue(undefined)
})

describe('DeckGridDeleteButton — press', () => {
  test('confirming the alert deletes the deck', async () => {
    confirmResponse(true)
    const wrapper = mountButton()

    await wrapper.button.trigger('click')
    await flushPromises()

    expect(mockDeleteDeck).toHaveBeenCalledExactlyOnceWith({ id: DECK.id })
  })

  test('cancelling the alert does not delete the deck', async () => {
    confirmResponse(false)
    const wrapper = mountButton()

    await wrapper.button.trigger('click')
    await flushPromises()

    expect(mockDeleteDeck).not.toHaveBeenCalled()
  })

  test('a failed delete shows an error notice', async () => {
    confirmResponse(true)
    mockDeleteDeck.mockRejectedValueOnce(new Error('write failed'))
    const wrapper = mountButton()

    await wrapper.button.trigger('click')
    await flushPromises()

    expect(mockNoticeError).toHaveBeenCalledTimes(1)
  })
})
