import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { useSessionCardWrites } from '@/views/study-session/composables/session-card-writes'

const { openMoveModalMock, moveCardsMock } = vi.hoisted(() => ({
  openMoveModalMock: vi.fn(),
  moveCardsMock: vi.fn().mockResolvedValue(undefined)
}))

vi.mock('@/composables/card', () => ({
  useCardMutations: () => ({ moveCards: moveCardsMock })
}))
vi.mock('@/composables/card-prompts', () => ({
  useCardPrompts: () => ({
    openMoveModal: openMoveModalMock
  })
}))

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 10, front_text: 'Q', back_text: 'A', state: 'passed', ...overrides }
}

function makeSetup() {
  const intend = vi.fn()
  const writes = useSessionCardWrites(intend)
  return { writes, intend }
}

beforeEach(() => {
  openMoveModalMock.mockReset()
  moveCardsMock.mockReset().mockResolvedValue(undefined)
})

describe('useSessionCardWrites — move', () => {
  test('is a no-op for an empty list', async () => {
    const { writes, intend } = makeSetup()

    expect(await writes.move([])).toEqual([])
    expect(openMoveModalMock).not.toHaveBeenCalled()
    expect(intend).not.toHaveBeenCalled()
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
    const { writes, intend } = makeSetup()

    expect(await writes.move([makeCard({ id: 1 })])).toEqual([])
    expect(moveCardsMock).not.toHaveBeenCalled()
    expect(intend).not.toHaveBeenCalled()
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
    const { writes, intend } = makeSetup()

    expect(await writes.move([already_home, moving])).toEqual([moving])
    expect(intend).toHaveBeenCalledExactlyOnceWith({ kind: 'cards-moved', card_ids: [2] })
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
