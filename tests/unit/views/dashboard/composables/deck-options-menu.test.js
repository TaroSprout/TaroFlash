import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { mockDeleteDeck } = vi.hoisted(() => ({ mockDeleteDeck: vi.fn() }))
const { mockOpenModal } = vi.hoisted(() => ({ mockOpenModal: vi.fn() }))

vi.mock('@/views/dashboard/composables/delete-deck', () => ({
  useDeleteDeck: () => ({ deleteDeck: mockDeleteDeck })
}))
vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockOpenModal
}))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal()),
  useI18n: () => ({ t: (key) => key })
}))

import { useDeckOptionsMenu } from '@/views/dashboard/composables/deck-options-menu'

const DECK = { id: 7, title: 'Test Deck' }

beforeEach(() => {
  mockDeleteDeck.mockReset()
  mockOpenModal.mockReset()
})

describe('useDeckOptionsMenu — options', () => {
  test('exposes exactly settings, rearrange, and delete, in that order', () => {
    const { options } = useDeckOptionsMenu({ onRearrange: vi.fn() })
    expect(options.value.map((o) => o.value)).toEqual(['settings', 'rearrange', 'delete'])
  })
})

describe('useDeckOptionsMenu — onSelect dispatch', () => {
  test('settings option opens the settings modal with the deck', () => {
    const { onSelect } = useDeckOptionsMenu({ onRearrange: vi.fn() })
    onSelect({ label: 'Settings', value: 'settings' }, DECK)
    expect(mockOpenModal).toHaveBeenCalledWith('deck-settings', { deck: DECK })
  })

  test('rearrange option calls the onRearrange callback', () => {
    const onRearrange = vi.fn()
    const { onSelect } = useDeckOptionsMenu({ onRearrange })
    onSelect({ label: 'Rearrange', value: 'rearrange' }, DECK)
    expect(onRearrange).toHaveBeenCalledTimes(1)
  })

  test('delete option deletes the deck', () => {
    const { onSelect } = useDeckOptionsMenu({ onRearrange: vi.fn() })
    onSelect({ label: 'Delete', value: 'delete' }, DECK)
    expect(mockDeleteDeck).toHaveBeenCalledExactlyOnceWith(DECK)
  })
})
