import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { useCardSides } from '@/views/study-session/composables/card-sides'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

const STARTING_SIDE_BY_DECK = { 1: 'front', 2: 'back' }

function makeSides({ startingSideFor, active } = {}) {
  const active_card = shallowRef(active)
  const sides = useCardSides({
    startingSideFor: startingSideFor ?? ((deck_id) => STARTING_SIDE_BY_DECK[deck_id] ?? 'front'),
    activeCard: () => active_card.value
  })
  return { sides, active_card }
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('current side', () => {
  test.each([
    ['front', 1],
    ['back', 2]
  ])('opens on the active card deck side (%s)', (side, deck_id) => {
    const { sides } = makeSides({ active: { id: 1, deck_id } })

    expect(sides.current_card_side.value).toBe(side)
    expect(sides.is_starting_side.value).toBe(true)
  })

  test('is_starting_side is relative to a "back" starting side', () => {
    const { sides } = makeSides({ active: { id: 1, deck_id: 2 } })

    sides.flip()

    expect(sides.current_card_side.value).toBe('front')
    expect(sides.is_starting_side.value).toBe(false)
  })

  test('a flip belongs to its card, so the next card opens on its own deck side', () => {
    const { sides, active_card } = makeSides({ active: { id: 1, deck_id: 1 } })

    sides.flip()
    expect(sides.current_card_side.value).toBe('back')

    active_card.value = { id: 2, deck_id: 2 }

    expect(sides.current_card_side.value).toBe('back')
    expect(sides.is_starting_side.value).toBe(true)
  })

  test('reset returns the active card to its starting side', () => {
    const { sides } = makeSides({ active: { id: 1, deck_id: 1 } })

    sides.flip()
    sides.reset()

    expect(sides.current_card_side.value).toBe('front')
  })

  test('flipping with no active card leaves the side alone', () => {
    const { sides } = makeSides()

    sides.flip()

    expect(sides.current_card_side.value).toBe('front')
  })
})

describe('flip sfx', () => {
  test.each([
    ['front', 1],
    ['back', 2]
  ])('is relative to a "%s" starting side', (_side, deck_id) => {
    const { sides } = makeSides({ active: { id: 1, deck_id } })

    sides.flip()
    expect(mockEmitSfx).toHaveBeenLastCalledWith('card.flip-away')

    sides.flip()
    expect(mockEmitSfx).toHaveBeenLastCalledWith('card.flip-back')
  })
})

describe('startingSideForCard', () => {
  test('a "random" deck rolls once per card and keeps the roll', () => {
    const random_spy = vi.spyOn(Math, 'random').mockReturnValue(0.9)
    const { sides } = makeSides({ startingSideFor: () => 'random' })
    const card = { id: 1101, deck_id: 1 }

    const first = sides.startingSideForCard(card)
    random_spy.mockReturnValue(0.1)

    expect([first, sides.startingSideForCard(card), sides.startingSideForCard(card)]).toEqual([
      'back',
      'back',
      'back'
    ])
  })

  test('the active side reads the same roll as startingSideForCard', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1)
    const card = { id: 1102, deck_id: 1 }
    const { sides } = makeSides({ startingSideFor: () => 'random', active: card })

    const reads = [
      sides.current_card_side.value,
      sides.startingSideForCard(card),
      sides.startingSideForCard(card)
    ]

    expect(reads).toEqual(['front', 'front', 'front'])
  })

  test('two cards in a random deck roll independently', () => {
    const random_spy = vi.spyOn(Math, 'random')
    const { sides } = makeSides({ startingSideFor: () => 'random' })

    random_spy.mockReturnValueOnce(0.1)
    const side_1 = sides.startingSideForCard({ id: 1103, deck_id: 1 })
    random_spy.mockReturnValueOnce(0.9)
    const side_2 = sides.startingSideForCard({ id: 1104, deck_id: 1 })

    expect(side_1).toBe('front')
    expect(side_2).toBe('back')
  })

  test('a "front"/"back" deck never rolls', () => {
    const random_spy = vi.spyOn(Math, 'random')
    const { sides } = makeSides()
    const front_card = { id: 1105, deck_id: 1 }
    const back_card = { id: 1106, deck_id: 2 }

    expect(sides.startingSideForCard(front_card)).toBe('front')
    expect(sides.startingSideForCard(front_card)).toBe('front')
    expect(sides.startingSideForCard(back_card)).toBe('back')
    expect(sides.startingSideForCard(back_card)).toBe('back')
    expect(random_spy).not.toHaveBeenCalled()
  })

  test('returns "front" when no card is given', () => {
    const { sides } = makeSides()

    expect(sides.startingSideForCard(undefined)).toBe('front')
  })
})
