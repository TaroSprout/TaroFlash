import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ warn: vi.fn(), error: vi.fn(), deleteDeck: vi.fn() }))

vi.mock('@/composables/alert', () => ({ useAlert: () => ({ warn: mocks.warn }) }))
vi.mock('@/stores/notice-store', () => ({ useNoticeStore: () => ({ error: mocks.error }) }))
vi.mock('@/composables/data', () => ({ useDeckWrites: () => ({ deleteDeck: mocks.deleteDeck }) }))

import { useDeleteDeck } from '@/views/dashboard/composables/delete-deck'

const DECK = { id: 'deck-7', title: 'Deck 7' }

function deleteAnswering(confirmed) {
  mocks.warn.mockReturnValueOnce({ response: Promise.resolve(confirmed) })
  return useDeleteDeck().deleteDeck(DECK)
}

beforeEach(() => vi.resetAllMocks())

describe('useDeleteDeck', () => {
  test('confirming deletes the deck from the device', async () => {
    await deleteAnswering(true)

    expect(mocks.warn).toHaveBeenCalledExactlyOnceWith({
      title: 'alert.delete-deck.title',
      message: 'alert.delete-deck.message',
      confirmLabel: 'alert.delete-deck.confirm',
      confirmAudio: 'card.delete'
    })
    expect(mocks.deleteDeck).toHaveBeenCalledExactlyOnceWith({ id: 'deck-7' })
    expect(mocks.error).not.toHaveBeenCalled()
  })

  test('cancelling leaves the deck alone', async () => {
    await deleteAnswering(false)
    expect(mocks.deleteDeck).not.toHaveBeenCalled()
  })

  test('a failed delete shows an error toast', async () => {
    mocks.deleteDeck.mockRejectedValueOnce(new Error('write failed'))

    await deleteAnswering(true)

    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('toast.error.deck-delete-failed')
  })
})
