import { describe, test, expect } from 'vite-plus/test'
import { firingsOn } from '@/game/session/round'

const PLAIN = {
  card_id: 'a',
  recall: 0.9,
  risk: 0.2,
  hardness: 0,
  before_interval: 5,
  learning: false,
  overdue: false,
  hard: false
}

const CARDS = {
  learning: { ...PLAIN, learning: true },
  mature: { ...PLAIN, before_interval: 30 },
  overdue: { ...PLAIN, overdue: true },
  hard: { ...PLAIN, hard: true }
}

const FIRES_ON = {
  the_fool: 'learning',
  old_willow: 'mature',
  lotus: 'overdue',
  the_ram: 'hard'
}

const PAIRS = Object.entries(FIRES_ON).flatMap(([key, own]) =>
  Object.keys(CARDS).map((kind) => [key, kind, kind === own ? 1 : 0])
)

describe('firingsOn', () => {
  test.each(PAIRS)('%s against a card that is only %s fires %i times', (key, kind, count) => {
    const loadout = [{ key, level: 1 }]

    expect(firingsOn({ loadout }, CARDS[kind])).toHaveLength(count)
  })

  test.each([
    [20, []],
    [21, [{ slot: 0, percent: 50 }]]
  ])('reads Old Willow against an interval of %i days', (before_interval, firings) => {
    const loadout = [{ key: 'old_willow', level: 1 }]

    expect(firingsOn({ loadout }, { ...PLAIN, before_interval })).toEqual(firings)
  })

  describe.each(Object.entries(FIRES_ON))('%s', (key, kind) => {
    test.each([
      [1, 50],
      [2, 100],
      [3, 150]
    ])('at level %i raises by %i percent', (level, percent) => {
      const loadout = [{ key, level }]

      expect(firingsOn({ loadout }, CARDS[kind])).toEqual([{ slot: 0, percent }])
    })
  })

  test('lists firings in slot order, skipping a slot that does not match', () => {
    const card = { ...PLAIN, hard: true, overdue: true }
    const loadout = [
      { key: 'the_ram', level: 2 },
      { key: 'the_fool', level: 3 },
      { key: 'lotus', level: 1 }
    ]

    expect(firingsOn({ loadout }, card)).toEqual([
      { slot: 0, percent: 100 },
      { slot: 2, percent: 50 }
    ])
  })

  test('lists two copies at different levels', () => {
    const loadout = [
      { key: 'lotus', level: 3 },
      { key: 'lotus', level: 1 }
    ]

    expect(firingsOn({ loadout }, CARDS.overdue)).toEqual([
      { slot: 0, percent: 150 },
      { slot: 1, percent: 50 }
    ])
  })

  test('lists nothing for an empty loadout', () => {
    expect(firingsOn({ loadout: [] }, CARDS.overdue)).toEqual([])
  })
})
