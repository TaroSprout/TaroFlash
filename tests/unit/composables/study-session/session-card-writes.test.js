import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import {
  faceValues,
  useSessionCardWrites
} from '@/views/study-session/composables/session-card-writes'

const { confirmDeleteMock, openMoveModalMock, deleteCardsMock, moveCardsMock, saveCardMock } =
  vi.hoisted(() => ({
    confirmDeleteMock: vi.fn(),
    openMoveModalMock: vi.fn(),
    deleteCardsMock: vi.fn().mockResolvedValue(undefined),
    moveCardsMock: vi.fn().mockResolvedValue(undefined),
    saveCardMock: vi.fn().mockResolvedValue(undefined)
  }))

const { mockNotice } = vi.hoisted(() => ({
  mockNotice: { error: vi.fn(), success: vi.fn(), warn: vi.fn() }
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key) => key })
}))
vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => mockNotice
}))
vi.mock('@/composables/card', () => ({
  useCardMutations: () => ({
    deleteCards: deleteCardsMock,
    moveCards: moveCardsMock,
    saveCard: saveCardMock,
    insertCard: vi.fn(),
    setCardImage: vi.fn(),
    deleteCardImage: vi.fn()
  })
}))
vi.mock('@/composables/card-prompts', () => ({
  useCardPrompts: () => ({
    confirmDelete: confirmDeleteMock,
    openMoveModal: openMoveModalMock
  })
}))

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', state: 'passed', ...overrides }
}

function makeSetup() {
  const dispatch = vi.fn()
  const writes = useSessionCardWrites(dispatch)
  return { writes, dispatch }
}

function removedIds(dispatch) {
  return dispatch.mock.calls
    .map(([command]) => command)
    .filter((command) => command.type === 'card-removed')
    .map((command) => command.card_id)
}

beforeEach(() => {
  confirmDeleteMock.mockReset()
  openMoveModalMock.mockReset()
  deleteCardsMock.mockReset().mockResolvedValue(undefined)
  moveCardsMock.mockReset().mockResolvedValue(undefined)
  saveCardMock.mockReset().mockResolvedValue(undefined)
  mockNotice.error.mockReset()
})

describe('faceValues', () => {
  test('maps a face and its text onto the card field', () => {
    expect(faceValues('front', 'Hello')).toEqual({ front_text: 'Hello' })
    expect(faceValues('back', 'World')).toEqual({ back_text: 'World' })
  })
})

describe('useSessionCardWrites — save', () => {
  test('saving is false initially', () => {
    const { writes } = makeSetup()

    expect(writes.saving.value).toBe(false)
  })

  test('saving is true during the await and false after', async () => {
    let resolve
    saveCardMock.mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    const { writes } = makeSetup()

    const saved = writes.save(makeCard(), { front_text: 'x' })
    expect(writes.saving.value).toBe(true)

    resolve()
    await saved
    expect(writes.saving.value).toBe(false)
  })

  test('persists the values against the card', async () => {
    const { writes } = makeSetup()

    await writes.save(makeCard({ id: 42 }), { back_text: 'World' })

    expect(saveCardMock).toHaveBeenCalledWith(expect.objectContaining({ id: 42 }), {
      back_text: 'World'
    })
  })

  test('patches the session card via a card-edited command after the save resolves', async () => {
    const { writes, dispatch } = makeSetup()

    await writes.save(makeCard({ id: 42 }), { front_text: 'Hello' })

    expect(dispatch).toHaveBeenCalledWith({
      type: 'card-edited',
      card_id: 42,
      values: { front_text: 'Hello' }
    })
  })

  test('a rejected save shows the error notice, resets saving, and patches nothing', async () => {
    saveCardMock.mockRejectedValueOnce(new Error('boom'))
    const { writes, dispatch } = makeSetup()

    await writes.save(makeCard({ id: 42 }), { front_text: 'x' })

    expect(mockNotice.error).toHaveBeenCalledWith('toast.error.card-save-failed')
    expect(writes.saving.value).toBe(false)
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('useSessionCardWrites — remove', () => {
  test('is a no-op for an empty list', async () => {
    const { writes, dispatch } = makeSetup()

    expect(await writes.remove([])).toEqual([])
    expect(confirmDeleteMock).not.toHaveBeenCalled()
    expect(deleteCardsMock).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })

  test('confirms with the target count', async () => {
    confirmDeleteMock.mockResolvedValueOnce(true)
    const { writes } = makeSetup()

    await writes.remove([makeCard({ id: 1 }), makeCard({ id: 2 })])

    expect(confirmDeleteMock).toHaveBeenCalledWith(2)
  })

  test('a dismissed confirm deletes and drops nothing', async () => {
    confirmDeleteMock.mockResolvedValueOnce(false)
    const { writes, dispatch } = makeSetup()

    expect(await writes.remove([makeCard({ id: 1 })])).toEqual([])
    expect(deleteCardsMock).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })

  test('deletes the full target list on confirm', async () => {
    confirmDeleteMock.mockResolvedValueOnce(true)
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const { writes } = makeSetup()

    await writes.remove(cards)

    expect(deleteCardsMock).toHaveBeenCalledWith({ cards })
  })

  test('drops every deleted card from the session and resolves to them', async () => {
    confirmDeleteMock.mockResolvedValueOnce(true)
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 })]
    const { writes, dispatch } = makeSetup()

    expect(await writes.remove(cards)).toEqual(cards)
    expect(removedIds(dispatch)).toEqual([1, 2])
  })

  test('a rejected delete shows the error notice and drops nothing', async () => {
    confirmDeleteMock.mockResolvedValueOnce(true)
    deleteCardsMock.mockRejectedValueOnce(new Error('boom'))
    const { writes, dispatch } = makeSetup()

    expect(await writes.remove([makeCard({ id: 1 })])).toEqual([])
    expect(mockNotice.error).toHaveBeenCalledWith('toast.error.delete-cards-failed')
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('useSessionCardWrites — move', () => {
  test('is a no-op for an empty list', async () => {
    const { writes, dispatch } = makeSetup()

    expect(await writes.move([])).toEqual([])
    expect(openMoveModalMock).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })

  test('opens the modal with the single shared deck as the current deck', async () => {
    openMoveModalMock.mockResolvedValueOnce(undefined)
    const cards = [makeCard({ id: 1, deck_id: 10 }), makeCard({ id: 2, deck_id: 10 })]
    const { writes } = makeSetup()

    await writes.move(cards)

    expect(openMoveModalMock).toHaveBeenCalledWith(cards, 2, 10, expect.any(Function))
  })

  test('opens the modal with no current deck for a mixed-deck selection', async () => {
    openMoveModalMock.mockResolvedValueOnce(undefined)
    const cards = [makeCard({ id: 1, deck_id: 10 }), makeCard({ id: 2, deck_id: 20 })]
    const { writes } = makeSetup()

    await writes.move(cards)

    expect(openMoveModalMock).toHaveBeenCalledWith(cards, 2, undefined, expect.any(Function))
  })

  test('a dismissed modal moves and drops nothing', async () => {
    openMoveModalMock.mockResolvedValueOnce(undefined)
    const { writes, dispatch } = makeSetup()

    expect(await writes.move([makeCard({ id: 1 })])).toEqual([])
    expect(moveCardsMock).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })

  test('the move closure moves every card out of every distinct source deck', async () => {
    openMoveModalMock.mockImplementationOnce(async (_cards, _count, _current, move) => {
      await move(99)
      return { deck_id: 99 }
    })
    const cards = [makeCard({ id: 1, deck_id: 10 }), makeCard({ id: 2, deck_id: 20 })]
    const { writes } = makeSetup()

    await writes.move(cards)

    expect(moveCardsMock).toHaveBeenCalledWith({
      target_deck_id: 99,
      card_ids: [1, 2],
      source_deck_ids: [10, 20]
    })
  })

  test('drops only cards that left their deck — one already in the target deck stays', async () => {
    openMoveModalMock.mockResolvedValueOnce({ deck_id: 20 })
    const already_home = makeCard({ id: 1, deck_id: 20 })
    const moving = makeCard({ id: 2, deck_id: 10 })
    const { writes, dispatch } = makeSetup()

    expect(await writes.move([already_home, moving])).toEqual([moving])
    expect(removedIds(dispatch)).toEqual([2])
  })

  test('the move closure lets a rejected mutation propagate to the modal', async () => {
    openMoveModalMock.mockResolvedValueOnce(undefined)
    moveCardsMock.mockRejectedValueOnce(new Error('boom'))
    const { writes } = makeSetup()

    await writes.move([makeCard({ id: 1, deck_id: 10 })])

    const move = openMoveModalMock.mock.calls[0][3]
    await expect(move(99)).rejects.toThrow('boom')
  })
})
