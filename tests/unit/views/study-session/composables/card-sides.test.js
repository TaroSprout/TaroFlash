import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowRef } from 'vue'
import { rollSides, useCardSides } from '@/views/study-session/composables/card-sides'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

const STARTING_SIDE_BY_DECK = { 1: 'front', 2: 'back' }

function makeSides({ startingSideFor, active, rolled = {} } = {}) {
  const active_card = shallowRef(active)
  const rolled_sides = shallowRef(rolled)
  const sides = useCardSides({
    startingSideFor: startingSideFor ?? ((deck_id) => STARTING_SIDE_BY_DECK[deck_id] ?? 'front'),
    rolledSides: () => rolled_sides.value,
    activeCard: () => active_card.value
  })
  return { sides, active_card, rolled_sides }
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
  test('a "random" deck reads the side rolled for its card', () => {
    const rolled = { 1101: 'back', 1102: 'front' }
    const { sides } = makeSides({ startingSideFor: () => 'random', rolled })

    expect(sides.startingSideForCard({ id: 1101, deck_id: 1 })).toBe('back')
    expect(sides.startingSideForCard({ id: 1102, deck_id: 1 })).toBe('front')
  })

  test('the active side reads the same roll as startingSideForCard', () => {
    const card = { id: 1103, deck_id: 1 }
    const { sides } = makeSides({
      startingSideFor: () => 'random',
      active: card,
      rolled: { 1103: 'back' }
    })

    expect([sides.current_card_side.value, sides.startingSideForCard(card)]).toEqual([
      'back',
      'back'
    ])
  })

  test('a "random" card with no roll opens on the front', () => {
    const { sides } = makeSides({ startingSideFor: () => 'random' })

    expect(sides.startingSideForCard({ id: 1104, deck_id: 1 })).toBe('front')
  })

  test('a "front"/"back" deck ignores any roll', () => {
    const rolled = { 1105: 'back', 1106: 'front' }
    const { sides } = makeSides({ rolled })

    expect(sides.startingSideForCard({ id: 1105, deck_id: 1 })).toBe('front')
    expect(sides.startingSideForCard({ id: 1106, deck_id: 2 })).toBe('back')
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

describe('rollSides', () => {
  const startingSideFor = (deck_id) => ({ 1: 'front', 2: 'back', 3: 'random' })[deck_id]

  test('rolls a side for each card in a "random" deck only', () => {
    const roll = vi.fn().mockReturnValueOnce(0.1).mockReturnValueOnce(0.9)
    const cards = [
      { id: 1, deck_id: 3 },
      { id: 2, deck_id: 1 },
      { id: 3, deck_id: 2 },
      { id: 4, deck_id: 3 }
    ]

    expect(rollSides(cards, startingSideFor, roll)).toEqual({ 1: 'front', 4: 'back' })
    expect(roll).toHaveBeenCalledTimes(2)
  })

  test('rolls nothing when no deck is "random"', () => {
    const roll = vi.fn()

    expect(rollSides([{ id: 1, deck_id: 1 }], startingSideFor, roll)).toEqual({})
    expect(roll).not.toHaveBeenCalled()
  })
})
